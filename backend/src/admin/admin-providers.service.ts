import { notifyProfileDecision } from "../providers/profile-notifications";
import {
  BadRequestException,
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  Prisma,
  ProviderVerificationStatus,
  UserRole,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AdminProvidersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private async ensureAdmin(
    userId: string,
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

    if (user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        "Accès réservé à l'administration.",
      );
    }

    return user;
  }

  async getPendingProviders(
    adminId: string,
  ) {
    await this.ensureAdmin(adminId);

    return this.prisma.providerProfile.findMany({
      where: {
        verificationStatus:
          ProviderVerificationStatus.PENDING,
      },
      orderBy: {
        createdAt: "asc",
      },
      include: {
        wallet: true,
        activeWork: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            createdAt: true,
          },
        },
      },
    });
  }

  async getAllProviders(
    adminId: string,
  ) {
    await this.ensureAdmin(adminId);

    return this.prisma.providerProfile.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        wallet: true,
        activeWork: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
            createdAt: true,
          },
        },
      },
    });
  }

  // Liste administrative des comptes, y compris ceux sans fiche professionnelle.
  // Sélection explicite : ni mot de passe, ni OTP, ni jeton, ni données financières.
  async getProviderAccounts(adminId: string) {
    await this.ensureAdmin(adminId);
    return this.prisma.user.findMany({
      where: { role: UserRole.PROVIDER },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: {
        id: true, fullName: true, email: true, phone: true,
        role: true, createdAt: true, isEmailVerified: true,
        providerProfile: {
          select: {
            id: true, jobTitle: true, category: true, city: true, district: true,
            experience: true, priceFrom: true, isVerified: true,
            verificationStatus: true, missionsDone: true, rating: true, createdAt: true,
          },
        },
      },
    });
  }

  async getProvider(
    adminId: string,
    providerId: string,
  ) {
    await this.ensureAdmin(adminId);

    const profile =
      await this.prisma.providerProfile.findUnique({
        where: {
          id: providerId,
        },
        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              role: true,
              createdAt: true,
            },
          },
          wallet: {
            include: {
              transactions: { orderBy: { createdAt: "desc" }, take: 100 },
              recharges: { orderBy: { createdAt: "desc" }, take: 100 },
            },
          },
          activeWork: true,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        "Profil prestataire introuvable.",
      );
    }

    const settings = await this.prisma.platformSettings.findUnique({ where: { id: "global" } });
    const balance = profile.wallet?.balance ?? 0;
    const reservedBalance = profile.wallet?.reservedBalance ?? 0;
    const availableBalance = balance - reservedBalance;
    const minimumWalletBalance = settings?.minimumWalletBalance ?? 2000;
    return {
      ...profile,
      availableBalance,
      minimumWalletBalance,
      isVisible: !profile.isHidden && profile.isVerified &&
        profile.verificationStatus === ProviderVerificationStatus.APPROVED &&
        profile.user.role === UserRole.PROVIDER && !!profile.wallet &&
        reservedBalance >= 0 && balance >= reservedBalance &&
        availableBalance >= Math.max(0, minimumWalletBalance),
      freeTrial: {
        available: profile.freeTrialUsedAt === null && (settings?.freeTrialMaxCommission ?? 1000) > 0,
        usedAt: profile.freeTrialUsedAt,
        maximumCommission: settings?.freeTrialMaxCommission ?? 1000,
      },
    };
  }

  async approveProvider(
    adminId: string,
    providerId: string,
  ) {
    await this.ensureAdmin(adminId);

    const profile =
      await this.prisma.providerProfile.findUnique({
        where: {
          id: providerId,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        "Profil prestataire introuvable.",
      );
    }

    if (![profile.jobTitle, profile.category, profile.city].every(v => v.trim().length >= 2)) {
      throw new BadRequestException("Le profil professionnel est incomplet.");
    }

    if (
      profile.verificationStatus ===
      ProviderVerificationStatus.APPROVED
    ) {
      throw new BadRequestException(
        "Ce prestataire est déjà validé.",
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const current = await tx.providerProfile.findUnique({ where: { id: providerId } });
      if (!current || ![current.jobTitle, current.category, current.city].every(v => v.trim().length >= 2)) {
        throw new BadRequestException("Le profil professionnel est incomplet.");
      }
      const result = await tx.providerProfile.updateMany({
        where: { id: providerId, verificationStatus: { not: ProviderVerificationStatus.APPROVED } },
        data: {
          isVerified: true,
          verificationStatus: ProviderVerificationStatus.APPROVED,
          rejectionReason: null,
          verifiedAt: new Date(),
          verifiedById: adminId,
        },
      });
      if (result.count !== 1) {
        throw new BadRequestException("Ce prestataire est déjà validé ou introuvable.");
      }
      await tx.providerWallet.upsert({
        where: { providerId },
        update: {},
        create: { providerId, balance: 0, reservedBalance: 0, currency: "XOF" },
      });
      const provider = await tx.providerProfile.findUniqueOrThrow({
        where: { id: providerId },
        include: {
          wallet: true,
          activeWork: true,
          user: { select: { id: true, fullName: true, email: true, phone: true } },
        },
      });
      await tx.adminAuditLog.create({data: {actorId: adminId, action: "PROVIDER_APPROVED", targetType: "ProviderProfile", targetId: providerId, outcome: "SUCCESS"}});
      await notifyProfileDecision(tx, provider, true);
      return { message: "Prestataire validé.", welcomeBonusGranted: false, provider };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  async rejectProvider(
    adminId: string,
    providerId: string,
    reason: string,
  ) {
    await this.ensureAdmin(adminId);

    return this.prisma.$transaction(async tx => {
    const profile =
      await tx.providerProfile.findUnique({
        where: {
          id: providerId,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        "Profil prestataire introuvable.",
      );
    }

    const cleanReason =
      reason?.trim();

    if (!cleanReason) {
      throw new BadRequestException(
        "Veuillez indiquer le motif du refus.",
      );
    }

    const updated = await tx.providerProfile.update({
      where: {
        id: providerId,
      },
      data: {
        isVerified: false,

        verificationStatus:
          ProviderVerificationStatus.REJECTED,

        rejectionReason:
          cleanReason,

        verifiedAt: null,

        verifiedById: adminId,
      },
      include: {
        wallet: true,
        activeWork: true,
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
          },
        },
      },
    });
    if (profile.verificationStatus !== ProviderVerificationStatus.REJECTED || profile.rejectionReason !== cleanReason) {
      await notifyProfileDecision(tx, updated, false, cleanReason);
    }
    return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  // Compatibilité temporaire avec l'ancien contrôleur : aucun mouvement Gems.
  async grantGems(adminId: string, _providerId: string, _amount: number, _reason?: string) {
    await this.ensureAdmin(adminId);
    throw new GoneException("Le système Gems est désactivé. Utilisez le portefeuille DAYKARA.");
  }
  async setVisibility(adminId: string, providerId: string, hidden: boolean, reason: string) {
    await this.ensureAdmin(adminId);
    if (typeof reason !== "string" || !reason.trim() || reason.trim().length > 1000) throw new BadRequestException("Motif obligatoire (1000 caracteres maximum).");
    const clean = reason.trim();
    return this.prisma.$transaction(async tx => {
      const profile = await tx.providerProfile.findUnique({where: {id: providerId}});
      if (!profile) throw new NotFoundException("Prestataire introuvable.");
      if (profile.isHidden === hidden) return {isHidden: hidden, alreadyProcessed: true};
      const changed = await tx.providerProfile.updateMany({where: {id: providerId, isHidden: !hidden}, data: {isHidden: hidden, hiddenReason: hidden ? clean : null, hiddenAt: hidden ? new Date() : null, hiddenById: hidden ? adminId : null}});
      if (changed.count !== 1) throw new BadRequestException("Etat modifie simultanement.");
      await tx.providerVisibilityHistory.create({data: {providerId, actorId: adminId, action: hidden ? "HIDE" : "UNHIDE", reason: clean, previousHidden: !hidden, newHidden: hidden}});
      await tx.notification.create({data: {userId: profile.userId, type: hidden ? "PROVIDER_HIDDEN" : "PROVIDER_UNHIDDEN", title: hidden ? "Profil masque" : "Masquage leve", message: hidden ? `Votre profil a ete masque. Motif : ${clean}` : "Le masquage de votre profil a ete leve. Les autres conditions de visibilite restent applicables.", data: {providerId}}});
      await tx.adminAuditLog.create({data: {actorId: adminId, action: hidden ? "PROVIDER_HIDDEN" : "PROVIDER_UNHIDDEN", targetType: "ProviderProfile", targetId: providerId, reason: clean, outcome: "SUCCESS", beforeData: {isHidden: !hidden}, afterData: {isHidden: hidden}}});
      return {isHidden: hidden, alreadyProcessed: false};
    });
  }
  async visibilityHistory(adminId: string, providerId: string) {
    await this.ensureAdmin(adminId);
    return this.prisma.providerVisibilityHistory.findMany({where: {providerId}, orderBy: {createdAt: "desc"}, take: 100});
  }
}
