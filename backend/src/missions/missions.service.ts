import { protectMissionText, readPrivateWorkText, mergePrivateWorkText } from "./mission-contact-policy";
import { notifyWork, notifyWorkAccepted, notifyMatchingProviders, matchesProfession } from "../notifications/work-notices";
import { getMissionCategoryFilters } from "./mission-category-filter";
import { randomUUID, randomBytes, createHash } from "node:crypto";
import { normalizeMissionPhoto, missionPhotoMetadata, type MissionPhotoUpload } from "./mission-photo";
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  HttpException,
  HttpStatus,
} from "@nestjs/common";

import {
  CommissionStatus,
  LegalDocumentType,
  CancellationRequestStatus,
  MissionStatus,
  Prisma,
  ProviderVerificationStatus,
  UserRole,
} from "@prisma/client";

import { WalletOperationsService } from "../wallet/wallet-operations.service";
import { PlatformSettingsService } from "../platform-settings/platform-settings.service";
import { PrismaService } from "../prisma/prisma.service";

import { CreateGuestMissionDto } from "./dto/create-guest-mission.dto";
import { CreateMissionDto } from "./dto/create-mission.dto";
import { SearchMissionsDto } from "./dto/search-missions.dto";
import { UpdateMissionDto } from "./dto/update-mission.dto";

@Injectable()
export class MissionsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly operations: WalletOperationsService,
    private readonly settings: PlatformSettingsService,
  ) {}

  /*
   * ============================================================
   * INCLUDE COMMUN
   * ============================================================
   */

  private readonly missionInclude = {
    client: {
      select: {
        id: true,
        fullName: true,
      },
    },

    assignedProvider: {
      select: {
        id: true,
        jobTitle: true,
        category: true,
        city: true,
        rating: true,
        missionsDone: true,
        user: {
          select: {
            id: true,
            fullName: true,
          },
        },
      },
    },
  } satisfies Prisma.MissionInclude;

  /*
   * ============================================================
   * CRÉER UNE MISSION
   * ============================================================
   */

  async create(
    userId: string,
    dto: CreateMissionDto,
    upload?: MissionPhotoUpload,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: {
          id: userId,
        },

        select: {
          id: true,
          role: true,
        },
      });

    if (!user) {
      throw new NotFoundException(
        "Utilisateur introuvable.",
      );
    }

    if (
      user.role !== UserRole.CLIENT &&
      user.role !== UserRole.ADMIN
    ) {
      throw new ForbiddenException(
        "Seuls les clients peuvent publier une mission.",
      );
    }

    const { publicText, original } = protectMissionText({
      title: dto.title.trim(), description: dto.description.trim(), category: dto.category.trim(),
      city: dto.city.trim(), district: dto.district?.trim() || null,
    });
    const photo = upload ? await normalizeMissionPhoto(upload) : undefined;
    const id = randomUUID();
    return this.operations.runTransaction(async tx => {
    const mission = await tx.mission.create({
      data: {
        id,
        ...(photo ? {
          ...missionPhotoMetadata(id, photo),
          photo: { create: { data: new Uint8Array(photo.data) } },
        } : {}),
        clientId: userId,

        ...publicText,
        ...(original ? { privateText: { create: { original } } } : {}),

        budget:
          dto.budget ?? null,

        status:
          MissionStatus.PUBLISHED,
      },

      include:
        this.missionInclude,
    });
    await notifyMatchingProviders(tx, mission);
    return mission;
    });
  }

  // Publication sans JWT ni création de compte. Les coordonnées restent
  // dans MissionGuest, relation absente de missionInclude et de la recherche.
  async createGuest(dto: CreateGuestMissionDto, upload?: MissionPhotoUpload) {
    const fullName = dto.guestName?.trim();
    const phone = dto.guestPhone?.replace(/[\s()-]/g, "").trim() || null;
    const email = dto.guestEmail?.trim().toLowerCase() || null;
    const title = dto.title?.trim(), category = dto.category?.trim(), city = dto.city?.trim();
    const description = dto.description?.trim();
    if (!fullName || fullName.length < 2 || fullName.length > 120) {
      throw new BadRequestException("Renseignez votre nom.");
    }
    if (phone && !/^\+?\d{8,15}$/.test(phone)) throw new BadRequestException("Numéro de téléphone invalide.");
    if (!title || title.length < 3 || !category || !city || !description || description.length < 20) {
      throw new BadRequestException("Renseignez le titre, la catégorie, la ville et une description d'au moins 20 caractères.");
    }
    if (dto.budget == null || !Number.isSafeInteger(dto.budget) || dto.budget <= 0 || dto.budget > 2147483647) {
      throw new BadRequestException("Indiquez un budget entier strictement positif pour permettre l'acceptation de la mission.");
    }
    const types = [LegalDocumentType.TERMS_OF_USE, LegalDocumentType.PRIVACY_POLICY];
    if (!Array.isArray(dto.documentIds) || dto.documentIds.length !== types.length ||
        new Set(dto.documentIds).size !== types.length) {
      throw new BadRequestException("Veuillez accepter les deux documents juridiques client.");
    }
    const { publicText, original } = protectMissionText({ title, category, city, description, district: dto.district?.trim() || null });
    const guestAccessToken = randomBytes(32).toString("hex");
    const trackingHash = createHash("sha256").update(guestAccessToken).digest("hex");
    const photo = upload ? await normalizeMissionPhoto(upload) : undefined;
    const id = randomUUID();
    return this.operations.runTransaction(async tx => {
      const publications = await tx.legalPublication.findMany({
        where: { type: { in: types } },
        select: { type: true, documentId: true },
      });
      if (publications.length !== types.length || new Set(publications.map(p => p.type)).size !== types.length) {
        throw new ServiceUnavailableException("Les documents juridiques client ne sont pas tous publiés.");
      }
      if (publications.some(p => !dto.documentIds.includes(p.documentId))) {
        throw new ConflictException("Les documents juridiques ont changé. Consultez-les et acceptez-les de nouveau.");
      }
      // Complément persistant à la limitation IP : 3 missions par heure
      // pour chacun des moyens de contact renseignés.
      const recent = phone || email ? await tx.missionGuest.count({
        where: {
          createdAt: { gte: new Date(Date.now() - 60 * 60_000) },
          OR: [...(phone ? [{ phone }] : []), ...(email ? [{ email }] : [])],
        },
      }) : 0;
      if (recent >= 3) throw new HttpException("Vous avez publié plusieurs missions récemment. Réessayez plus tard.", HttpStatus.TOO_MANY_REQUESTS);
      const mission = await tx.mission.create({
        data: {
          id, ...publicText, budget: dto.budget, status: MissionStatus.PUBLISHED,
          guest: { create: { fullName, phone, email, trackingHash } },
          ...(original ? { privateText: { create: { original } } } : {}),
          ...(photo ? {
            ...missionPhotoMetadata(id, photo),
            photo: { create: { data: new Uint8Array(photo.data) } },
          } : {}),
        },
        include: this.missionInclude,
      });
      await tx.guestLegalAcceptance.createMany({
        data: publications.map(p => ({ missionId: id, documentId: p.documentId })),
      });
      await notifyMatchingProviders(tx, mission);
      return { ...this.publicMission(mission), guestAccessToken };
    });
  }

  private guestTokenHash(token: string | undefined) {
    if (!token || !/^[a-f0-9]{64}$/.test(token)) throw new NotFoundException("Suivi invité introuvable.");
    return createHash("sha256").update(token).digest("hex");
  }

  async guestStatus(missionId: string, token: string | undefined) {
    const guest = await this.prisma.missionGuest.findFirst({
      where: { missionId, trackingHash: this.guestTokenHash(token) },
      select: { phone: true, email: true, otherContact: true, mission: { select: { id: true, title: true, status: true, assignedProviderId: true, privateText: { select: { id: true } } } } },
    });
    if (!guest) throw new NotFoundException("Suivi invité introuvable.");
    const { id, title, status, assignedProviderId } = guest.mission;
    return { id, title, status, needsContact: status === MissionStatus.IN_PROGRESS && !!assignedProviderId && !guest.phone && !guest.email && !guest.otherContact && !guest.mission.privateText };
  }

  async submitGuestContact(missionId: string, token: string | undefined, contact: string) {
    const trackingHash = this.guestTokenHash(token);
    const value = typeof contact === "string" ? contact.trim() : "";
    if (value.length < 3 || value.length > 500) throw new BadRequestException("Renseignez un moyen de contact (3 à 500 caractères).");
    return this.operations.runTransaction(async tx => {
      const guest = await tx.missionGuest.findFirst({
        where: { missionId, trackingHash },
        select: { phone: true, email: true, otherContact: true, mission: { select: { status: true, assignedProvider: { select: { userId: true } } } } },
      });
      if (!guest) throw new NotFoundException("Suivi invité introuvable.");
      if (guest.mission.status !== MissionStatus.IN_PROGRESS || !guest.mission.assignedProvider) throw new ConflictException("La mission doit être acceptée et en cours.");
      if (guest.phone || guest.email || guest.otherContact) throw new ConflictException("Des coordonnées sont déjà enregistrées.");
      const updated = await tx.missionGuest.updateMany({
        where: { missionId, trackingHash, phone: null, email: null, otherContact: null, mission: { status: MissionStatus.IN_PROGRESS } },
        data: { otherContact: value },
      });
      if (updated.count !== 1) throw new ConflictException("Les coordonnées ont déjà été enregistrées ou la mission a changé.");
      await notifyWork(tx, guest.mission.assignedProvider.userId, "GUEST_CONTACT_ADDED",
        "Coordonnées du client disponibles", "Le client a ajouté un moyen de contact. Ouvrez votre mission pour le consulter.", { missionId });
      return { message: "Vos coordonnées ont été transmises au prestataire." };
    });
  }

  /*
   * ============================================================
   * MISSIONS PUBLIQUES
   * ============================================================
   */

  async findAll(
    dto: SearchMissionsDto,
  ) {
    const page =
      dto.page || 1;

    const limit =
      dto.limit || 10;

    const skip =
      (page - 1) * limit;

    const q =
      dto.q?.trim();

    const category =
      dto.category?.trim();

    const city =
      dto.city?.trim();

    const { queryCategory, selectedCategory } = await getMissionCategoryFilters(
      this.prisma, q, category, { status: dto.status ?? MissionStatus.PUBLISHED },
    );

    const where: Prisma.MissionWhereInput =
      {
        AND: [
          q
            ? {
                OR: [
                  {
                    title: {
                      contains: q,
                      mode: "insensitive",
                    },
                  },

                  {
                    description: {
                      contains: q,
                      mode: "insensitive",
                    },
                  },

                  queryCategory,

                  {
                    city: {
                      contains: q,
                      mode: "insensitive",
                    },
                  },

                  {
                    district: {
                      contains: q,
                      mode: "insensitive",
                    },
                  },
                ],
              }
            : {},

          selectedCategory,

          city
            ? {
                OR: [
                  {
                    city: {
                      contains: city,
                      mode: "insensitive",
                    },
                  },

                  {
                    district: {
                      contains: city,
                      mode: "insensitive",
                    },
                  },
                ],
              }
            : {},

          dto.status
            ? {
                status:
                  dto.status,
              }
            : {
                /*
                 * Par défaut, seules les missions
                 * encore disponibles sont publiques.
                 *
                 * Une mission acceptée passe à COMPLETED
                 * et disparaît donc automatiquement.
                 */
                status:
                  MissionStatus.PUBLISHED,
              },
        ],
      };

    const [
      missions,
      total,
    ] =
      await this.prisma.$transaction([
        this.prisma.mission.findMany({
          where,

          skip,

          take: limit,

          orderBy: {
            createdAt: "desc",
          },

          include:
            this.missionInclude,
        }),

        this.prisma.mission.count({
          where,
        }),
      ]);

    return {
      data: missions.map(m => this.publicMission(m)),

      meta: {
        page,

        limit,

        total,

        totalPages:
          Math.ceil(
            total / limit,
          ),

        hasNextPage:
          page * limit <
          total,

        hasPreviousPage:
          page > 1,
      },
    };
  }

  /*
   * ============================================================
   * MES MISSIONS CLIENT
   * ============================================================
   */

/*
 * ============================================================
 * MES MISSIONS
 * ============================================================
 *
 * CLIENT :
 *   → missions qu'il a publiées
 *
 * PROVIDER :
 *   → missions publiques qu'il a acceptées
 *
 * ADMIN :
 *   → missions qu'il a publiées
 * ============================================================
 */

async findMyMissions(
  userId: string,
  dto: SearchMissionsDto,
) {
  const page = dto.page || 1;
  const limit = dto.limit || 10;
  const skip = (page - 1) * limit;

  const user =
    await this.prisma.user.findUnique({
      where: {
        id: userId,
      },

      select: {
        id: true,
        role: true,

        providerProfile: {
          select: {
            id: true,
          },
        },
      },
    });

  if (!user) {
    throw new NotFoundException(
      "Utilisateur introuvable.",
    );
  }

  /*
   * ==========================================================
   * FILTRE SELON LE TYPE D'UTILISATEUR
   * ==========================================================
   */

  let ownershipWhere: Prisma.MissionWhereInput;

  if (user.role === UserRole.PROVIDER) {
    if (!user.providerProfile) {
      throw new ForbiddenException(
        "Vous devez créer votre profil prestataire.",
      );
    }

    /*
     * Pour un prestataire, "Mes missions" signifie :
     *
     * missions publiques qu'il a acceptées.
     *
     * assignedProviderId est renseigné au moment
     * de l'acceptation.
     */
    ownershipWhere = {
      assignedProviderId:
        user.providerProfile.id,
    };
  } else {
    /*
     * CLIENT ou ADMIN :
     *
     * missions publiées par cet utilisateur.
     */
    ownershipWhere = {
      clientId: user.id,
    };
  }

  const q = dto.q?.trim();
  const category = dto.category?.trim();
  const city = dto.city?.trim();

  const { queryCategory, selectedCategory } = await getMissionCategoryFilters(
    this.prisma, q, category,
    { AND: [ownershipWhere, ...(dto.status ? [{ status: dto.status }] : [])] },
  );

  const where: Prisma.MissionWhereInput = {
    AND: [
      ownershipWhere,

      q
        ? {
            OR: [
              {
                title: {
                  contains: q,
                  mode: "insensitive",
                },
              },

              {
                description: {
                  contains: q,
                  mode: "insensitive",
                },
              },

              queryCategory,

              {
                city: {
                  contains: q,
                  mode: "insensitive",
                },
              },

              {
                district: {
                  contains: q,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {},

      selectedCategory,

      city
        ? {
            OR: [
              {
                city: {
                  contains: city,
                  mode: "insensitive",
                },
              },

              {
                district: {
                  contains: city,
                  mode: "insensitive",
                },
              },
            ],
          }
        : {},

      dto.status
        ? {
            status: dto.status,
          }
        : {},
    ],
  };

  const [missions, total] =
    await this.prisma.$transaction([
      this.prisma.mission.findMany({
        where,

        skip,

        take: limit,

        orderBy: {
          createdAt: "desc",
        },

        include:
          this.missionInclude,
      }),

      this.prisma.mission.count({
        where,
      }),
    ]);

  return {
    data: missions,

    meta: {
      page,

      limit,

      total,

      totalPages:
        Math.ceil(
          total / limit,
        ),

      hasNextPage:
        page * limit < total,

      hasPreviousPage:
        page > 1,
    },
  };
}

  /*
   * ============================================================
   * DÉTAIL D'UNE MISSION
   * ============================================================
   */

  async findOne(
    id: string,
  ) {
    const mission =
      await this.prisma.mission.findUnique({
        where: {
          id,
        },

        include:
          this.missionInclude,
      });

    if (!mission) {
      throw new NotFoundException(
        "Mission introuvable.",
      );
    }

    return this.publicMission(mission);
  }

  /*
   * ============================================================
   * PROFIL PRESTATAIRE VALIDÉ
   * ============================================================
   */

  private publicMission<T extends { cancellationReason: string | null; cancellationReviewNote: string | null; cancellationReviewedBy: string | null }>(mission: T) {
    const { cancellationReason, cancellationReviewNote, cancellationReviewedBy, ...safe } = mission;
    return safe;
  }

  private async provider(tx: Prisma.TransactionClient, userId: string, approved = false) {
    if (approved) await tx.$queryRaw`SELECT id FROM "ProviderProfile" WHERE "userId" = ${userId} FOR UPDATE`;
    const p = await tx.providerProfile.findUnique({ where: { userId }, include: { user: { select: { role: true } } } });
    if (!p || p.user.role !== UserRole.PROVIDER) throw new ForbiddenException("Compte prestataire requis.");
    if (approved && p.isHidden) throw new ForbiddenException({ code: 'PROVIDER_HIDDEN', message: 'Votre profil est masqué. Vous ne pouvez pas accepter de nouvelles prestations.' });
    if (approved && (!p.isVerified || p.verificationStatus !== ProviderVerificationStatus.APPROVED)) throw new ForbiddenException({ code: 'PROVIDER_APPROVAL_REQUIRED', message: 'Votre profil professionnel doit être validé par DAYKARA avant d’accepter une mission.' });
    return p;
  }

  private async mission(tx: Prisma.TransactionClient, id: string) {
    const m = await tx.mission.findUnique({ where: { id }, include: this.missionInclude });
    if (!m) throw new NotFoundException("Mission introuvable.");
    return m;
  }

  private async pricing(tx: Prisma.TransactionClient, budget: number | null, usedAt: Date | null, useFreeTrial = false) {
    if (budget === null || !Number.isSafeInteger(budget) || budget <= 0 || budget > 2147483647) throw new BadRequestException("Un montant de prestation positif doit être fixé par le client.");
    const settings = await tx.platformSettings.upsert({ where: { id: "global" }, update: {}, create: { id: "global" } });
    const nominalCommission = this.settings.calculateCommission(budget, settings.commissionRateBps);
    const freeTrialAvailable = !usedAt && nominalCommission > 0 && nominalCommission <= settings.freeTrialMaxCommission;
    if (useFreeTrial && !freeTrialAvailable) throw new BadRequestException("Votre essai gratuit est indisponible.");
    const usesFreeTrial = useFreeTrial && freeTrialAvailable;
    const commissionAmount = usesFreeTrial ? 0 : nominalCommission;
    const clientTotalAmount = budget;
    if (clientTotalAmount > 2147483647) throw new BadRequestException("Montant total trop élevé.");
    return { freeTrialAvailable, minimumWalletBalance: settings.minimumWalletBalance, snapshot: { serviceAmount: budget - commissionAmount, commissionRateBps: settings.commissionRateBps, nominalCommission, commissionAmount, clientTotalAmount, usesFreeTrial, commissionStatus: usesFreeTrial && commissionAmount === 0 ? CommissionStatus.WAIVED : CommissionStatus.RESERVED } };
  }

  async getEligibility(missionId: string, userId: string, useFreeTrial = false) {
    return this.operations.runTransaction(async tx => {
      const p = await this.provider(tx, userId, true);
      const m = await this.mission(tx, missionId);
      if (!matchesProfession(m.category, p)) throw new ForbiddenException({ code: "MISSION_PROFESSION_MISMATCH", message: "Cette mission ne correspond pas à votre métier validé." });
      const { snapshot, minimumWalletBalance, freeTrialAvailable } = await this.pricing(tx, m.budget, p.freeTrialUsedAt, useFreeTrial);
      const wallet = await this.operations.getOrCreateWallet(tx, p.id);
      const active = await tx.providerActiveWork.findUnique({ where: { providerId: p.id } });
      const availableBalance = wallet.balance - wallet.reservedBalance;
      const isFullyFreeTrial = snapshot.usesFreeTrial && snapshot.commissionAmount === 0;
      const requiredBalance = isFullyFreeTrial ? 0 : Math.max(minimumWalletBalance, snapshot.commissionAmount + 1);
      return { ...snapshot, freeTrialAvailable, providerNetAmount: snapshot.serviceAmount, isFullyFreeTrial, minimumWalletBalance, availableBalance, requiredBalance, missingAmount: Math.max(0, requiredBalance - availableBalance), hasActiveWork: !!active, canAccept: !active && m.status === MissionStatus.PUBLISHED && !m.assignedProviderId && m.clientId !== userId && availableBalance >= requiredBalance };
    });
  }

  // Appelée uniquement après contrôle du prestataire attribué.
  private async missionClientContact(tx: Prisma.TransactionClient, mission: { id: string; clientId: string | null }) {
    if (mission.clientId) {
      return tx.user.findUniqueOrThrow({
        where: { id: mission.clientId },
        select: { id: true, fullName: true, phone: true, email: true },
      });
    }
    const guest = await tx.missionGuest.findUnique({
      where: { missionId: mission.id },
      select: { fullName: true, phone: true, email: true, otherContact: true },
    });
    if (!guest) throw new NotFoundException("Coordonnées du client invité introuvables.");
    return { id: null, ...guest };
  }

  async acceptMission(missionId: string, userId: string, useFreeTrial = false) {
    return this.operations.runTransaction(async tx => {
      const p = await this.provider(tx, userId, true);
      const m = await this.mission(tx, missionId);
      const alreadyAccepted = m.assignedProviderId === p.id && (m.status === MissionStatus.IN_PROGRESS || m.status === MissionStatus.COMPLETED);
      if (!alreadyAccepted) {
        if (!matchesProfession(m.category, p)) throw new ForbiddenException({ code: "MISSION_PROFESSION_MISMATCH", message: "Cette mission ne correspond pas à votre métier validé." });
        if (m.status !== MissionStatus.PUBLISHED || m.assignedProviderId || m.clientId === userId) throw new ConflictException("Mission indisponible.");
        const { snapshot, minimumWalletBalance } = await this.pricing(tx, m.budget, p.freeTrialUsedAt, useFreeTrial);
        await this.operations.createActiveWork(tx, p.id, { missionId });
        await this.operations.reserveCommission(tx, p.id, snapshot.commissionAmount, minimumWalletBalance, snapshot.usesFreeTrial, { missionId });
        await tx.mission.update({ where: { id: missionId }, data: { ...snapshot, assignedProviderId: p.id, status: MissionStatus.IN_PROGRESS } });
        const guest = m.clientId ? null : await tx.missionGuest.findUnique({ where: { missionId }, select: { email: true } });
        await notifyWorkAccepted(tx, { clientId: m.clientId, guestEmail: guest?.email, missionId });
      }
      const mission = await this.mission(tx, missionId);
      const wallet = await this.operations.getOrCreateWallet(tx, p.id);
      const clientContact = await this.missionClientContact(tx, mission);
      const privateText = readPrivateWorkText((await tx.workPrivateText.findUnique({ where: { missionId }, select: { original: true } }))?.original);
      return { message: alreadyAccepted ? "Mission déjà acceptée." : "Mission acceptée. Aucun débit définitif.", alreadyAccepted, mission, clientContact, privateText, missionsDone: p.missionsDone, balance: wallet.balance, reservedBalance: wallet.reservedBalance, availableBalance: wallet.balance - wallet.reservedBalance };
    });
  }

  async completeMission(missionId: string, userId: string) {
    return this.operations.runTransaction(async tx => {
      const p = await this.provider(tx, userId);
      const m = await this.mission(tx, missionId);
      if (m.assignedProviderId !== p.id) throw new ForbiddenException("Mission non attribuée à votre compte.");
      if (m.status === MissionStatus.COMPLETED) return { message: "Mission déjà terminée.", alreadyCompleted: true, mission: m };
      if (m.status !== MissionStatus.IN_PROGRESS || m.cancellationStatus === CancellationRequestStatus.PENDING) throw new ConflictException("Clôture impossible dans cet état.");
      if (m.usesFreeTrial) await this.operations.consumeFreeTrial(tx, p.id, { missionId });
      if (m.commissionStatus === CommissionStatus.RESERVED) await this.operations.debitCommission(tx, p.id, { missionId });
      else if (m.commissionStatus !== CommissionStatus.WAIVED || !m.usesFreeTrial || m.commissionAmount !== 0) throw new ConflictException("Statut financier invalide.");
      const mission = await tx.mission.update({ where: { id: missionId }, data: { status: MissionStatus.COMPLETED, completedAt: new Date(), commissionStatus: m.commissionStatus === CommissionStatus.WAIVED ? CommissionStatus.WAIVED : CommissionStatus.DEBITED, commissionDebitedAt: (m.commissionAmount ?? 0) > 0 ? new Date() : null }, include: this.missionInclude });
      await tx.providerProfile.update({ where: { id: p.id }, data: { missionsDone: { increment: 1 } } });
      await this.operations.releaseActiveWork(tx, p.id, { missionId });
      return { message: "Mission terminée.", alreadyCompleted: false, mission };
    });
  }


  async getMissionContact(missionId: string, userId: string) {
    return this.operations.runTransaction(async tx => {
      const p = await this.provider(tx, userId);
      const m = await this.mission(tx, missionId);
      if (m.assignedProviderId !== p.id || (m.status !== MissionStatus.IN_PROGRESS && m.status !== MissionStatus.COMPLETED)) throw new ForbiddenException("Coordonnées indisponibles.");
      const client = await this.missionClientContact(tx, m);
      const privateText = readPrivateWorkText((await tx.workPrivateText.findUnique({ where: { missionId }, select: { original: true } }))?.original);
      return { missionId, client, privateText };
    });
  }

  async getPhoto(missionId: string, version?: string) {
    if (version !== undefined && (typeof version !== "string" || !/^[a-f0-9-]{36}$/i.test(version))) {
      throw new NotFoundException("Photo introuvable.");
    }
    const photo = await this.prisma.missionPhoto.findFirst({
      where: { missionId, ...(version ? { mission: { imageUrl: `/missions/${missionId}/photo?v=${version}` } } : {}) },
      select: { data: true },
    });
    if (!photo) throw new NotFoundException("Photo introuvable.");
    return photo.data;
  }

  async update(missionId: string, userId: string, dto: UpdateMissionDto, upload?: MissionPhotoUpload) {
    if (upload && dto.removePhoto) throw new BadRequestException("Choisissez une nouvelle photo ou sa suppression.");
    const checkEditable = (m: { clientId: string | null; assignedProviderId: string | null; status: MissionStatus }) => {
      if (m.clientId !== userId) throw new ForbiddenException("Modification non autorisée.");
      if (m.assignedProviderId || (m.status !== MissionStatus.PUBLISHED && m.status !== MissionStatus.DRAFT)) throw new ConflictException("Mission non modifiable.");
    };
    // Vérifier le propriétaire avant d'engager le coût du traitement d'image.
    if (upload) checkEditable(await this.mission(this.prisma, missionId));
    const photo = upload ? await normalizeMissionPhoto(upload) : undefined;
    return this.operations.runTransaction(async tx => {
      const m = await this.mission(tx, missionId);
      checkEditable(m);
      const stored = await tx.workPrivateText.findUnique({ where: { missionId }, select: { original: true } });
      const merged = mergePrivateWorkText({
        title: m.title, description: m.description, category: m.category, city: m.city, district: m.district,
      }, stored?.original, {
        title: dto.title?.trim(), description: dto.description?.trim(), category: dto.category?.trim(),
        city: dto.city?.trim(), district: dto.district === undefined ? undefined : dto.district?.trim() || null,
      });
      const { publicText, original } = protectMissionText(merged);
      if (original) await tx.workPrivateText.upsert({ where: { missionId }, create: { missionId, original }, update: { original } });
      else if (stored) await tx.workPrivateText.deleteMany({ where: { missionId } });
      if (dto.removePhoto) await tx.missionPhoto.deleteMany({ where: { missionId } });
      if (photo) await tx.missionPhoto.upsert({
        where: { missionId },
        create: { missionId, data: new Uint8Array(photo.data) },
        update: { data: new Uint8Array(photo.data) },
      });
      return tx.mission.update({
        where: { id: missionId },
        data: {
          ...publicText, budget: dto.budget,
          ...(photo ? missionPhotoMetadata(missionId, photo) : dto.removePhoto ?
            { imageUrl: null, imageSize: null, imageWidth: null, imageHeight: null } : {}),
        },
        include: this.missionInclude,
      });
    });
  }

  async cancel(missionId: string, userId: string) {
    return this.operations.runTransaction(async tx => {
      const m = await this.mission(tx, missionId);
      if (m.clientId !== userId) throw new ForbiddenException("Annulation non autorisée.");
      if (m.status === MissionStatus.CANCELLED) return m;
      if (m.assignedProviderId || (m.status !== MissionStatus.PUBLISHED && m.status !== MissionStatus.DRAFT)) throw new ConflictException("Une mission acceptée nécessite une demande d’annulation.");
      return tx.mission.update({ where: { id: missionId }, data: { status: MissionStatus.CANCELLED }, include: this.missionInclude });
    });
  }

  async requestCancellation(missionId: string, userId: string, dto: { reason: string }) {
    const reason = dto.reason?.trim();
    if (!reason || reason.length < 5 || reason.length > 1000) throw new BadRequestException("Motif invalide.");
    return this.operations.runTransaction(async tx => {
      const m = await this.mission(tx, missionId);
      if (m.clientId !== userId) throw new ForbiddenException("Seul le client peut demander l’annulation.");
      if (m.status !== MissionStatus.IN_PROGRESS || m.cancellationStatus === CancellationRequestStatus.PENDING) throw new ConflictException("Demande impossible.");
      return tx.mission.update({ where: { id: missionId }, data: { cancellationStatus: CancellationRequestStatus.PENDING, cancellationReason: reason, cancellationRequestedAt: new Date(), cancellationReviewedAt: null, cancellationReviewedBy: null, cancellationReviewNote: null }, include: this.missionInclude });
    });
  }

  async reviewCancellation(missionId: string, userId: string, approved: boolean, dto: { note: string }) {
    const note = dto.note?.trim();
    if (!note || note.length < 5 || note.length > 1000) throw new BadRequestException("Note invalide.");
    return this.operations.runTransaction(async tx => {
      const admin = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (admin?.role !== UserRole.ADMIN) throw new ForbiddenException("Administrateur requis.");
      const m = await this.mission(tx, missionId);
      if (m.status !== MissionStatus.IN_PROGRESS || m.cancellationStatus !== CancellationRequestStatus.PENDING || !m.assignedProviderId) throw new ConflictException("Aucune demande à traiter.");
      if (approved) {
        if (m.commissionStatus === CommissionStatus.RESERVED) await this.operations.releaseCommission(tx, m.assignedProviderId, { missionId });
        else if (m.commissionStatus !== CommissionStatus.WAIVED || !m.usesFreeTrial || m.commissionAmount !== 0) throw new ConflictException("Statut financier invalide.");
        await this.operations.releaseActiveWork(tx, m.assignedProviderId, { missionId });
      }
      return tx.mission.update({ where: { id: missionId }, data: { cancellationStatus: approved ? CancellationRequestStatus.APPROVED : CancellationRequestStatus.REJECTED, cancellationReviewedAt: new Date(), cancellationReviewedBy: userId, cancellationReviewNote: note, ...(approved ? { status: MissionStatus.CANCELLED, commissionStatus: CommissionStatus.RELEASED } : {}) }, include: this.missionInclude });
    });
  }

  async remove(missionId: string, userId: string) {
    return this.operations.runTransaction(async tx => {
      const m = await this.mission(tx, missionId);
      if (m.clientId !== userId) throw new ForbiddenException("Suppression non autorisée.");
      if (m.assignedProviderId || m.commissionStatus !== CommissionStatus.NOT_SET || m.status === MissionStatus.IN_PROGRESS || m.status === MissionStatus.COMPLETED) throw new ConflictException("Historique à conserver.");
      await tx.mission.delete({ where: { id: missionId } });
      return { message: "Mission supprimée avec succès." };
    });
  }
}
