import { vulcanisateurProviderMatches } from "../search/category-aliases";
import { notifyProfileSubmitted } from "./profile-notifications";
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import {
  Prisma,
  ProviderVerificationStatus,
  UserRole,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";
import { CreateProviderDto } from "./dto/create-provider.dto";
import { SearchProvidersDto } from "./dto/search-providers.dto";
import { UpdateProviderDto } from "./dto/update-provider.dto";

@Injectable()
export class ProvidersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // Filtre commun : solde disponible = solde total - solde reserve.
  private async publicVisibility(): Promise<Prisma.ProviderProfileWhereInput> {
    const settings = await this.prisma.platformSettings.findUnique({
      where: { id: "global" },
    });
    const minimum = Math.max(1, settings?.minimumWalletBalance ?? 2000);
    const wallets = await this.prisma.$queryRaw<{ providerId: string }[]>`
      SELECT "providerId" FROM "ProviderWallet"
      WHERE "balance" - "reservedBalance" >= ${minimum}
        AND "reservedBalance" >= 0
        AND "balance" >= "reservedBalance"
    `;
    return {
      isHidden: false,
      isVerified: true,
      verificationStatus: ProviderVerificationStatus.APPROVED,
      user: { role: UserRole.PROVIDER },
      id: { in: wallets.map((wallet) => wallet.providerId) },
    };
  }

  // Expose only availability, never the identifiers of active missions.
  private withAvailability<T extends { activeWork: { providerId: string } | null }>(provider: T) {
    const { activeWork, ...publicProvider } = provider;
    // Never expose administrative visibility metadata publicly.
    for (const key of ['isHidden', 'hiddenReason', 'hiddenAt', 'hiddenById', 'rejectionReason', 'verifiedById']) {
      delete (publicProvider as Record<string, unknown>)[key];
    }
    const hasActiveWork = activeWork !== null;
    return {
      ...publicProvider,
      hasActiveWork,
      isAvailable: !hasActiveWork,
      availabilityStatus: hasActiveWork ? ("BUSY" as const) : ("AVAILABLE" as const),
    };
  }

  /*
   * ============================================================
   * CALCUL DISTANCE
   * ============================================================
   *
   * Formule de Haversine.
   *
   * Retour en kilomètres.
   */
  private calculateDistanceKm(
    latitude1: number,
    longitude1: number,
    latitude2: number,
    longitude2: number,
  ): number {
    const earthRadiusKm = 6371;

    const toRadians = (
      degrees: number,
    ) => {
      return (
        degrees *
        (Math.PI / 180)
      );
    };

    const latitudeDelta =
      toRadians(
        latitude2 -
          latitude1,
      );

    const longitudeDelta =
      toRadians(
        longitude2 -
          longitude1,
      );

    const lat1 =
      toRadians(latitude1);

    const lat2 =
      toRadians(latitude2);

    const a =
      Math.sin(
        latitudeDelta / 2,
      ) ** 2 +
      Math.cos(lat1) *
        Math.cos(lat2) *
        Math.sin(
          longitudeDelta / 2,
        ) **
          2;

    const c =
      2 *
      Math.atan2(
        Math.sqrt(a),
        Math.sqrt(1 - a),
      );

    return (
      earthRadiusKm * c
    );
  }

  /*
   * ============================================================
   * CREER PROFIL
   * ============================================================
   */

  async createProfile(
    userId: string,
    dto: CreateProviderDto,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: {
          id: userId,
        },
      });

    if (!user) {
      throw new NotFoundException(
        "Utilisateur introuvable.",
      );
    }

    if (
      user.role !==
      UserRole.PROVIDER
    ) {
      throw new ForbiddenException(
        "Seuls les prestataires peuvent créer un profil professionnel.",
      );
    }

    const existingProfile =
      await this.prisma.providerProfile.findUnique({
        where: {
          userId,
        },
      });

    if (existingProfile) {
      throw new BadRequestException(
        "Vous avez déjà un profil prestataire.",
      );
    }

    this.assertCompleteProfile(dto);
    return this.prisma.$transaction(async tx => {
    const created = await tx.providerProfile.create({
      data: {
        userId,

        jobTitle:
          dto.jobTitle.trim(),

        category:
          dto.category.trim(),

        city:
          dto.city.trim(),

        district:
          dto.district?.trim() ||
          null,

        experience:
          dto.experience ??
          null,

        priceFrom:
          dto.priceFrom ??
          null,

        description:
          dto.description?.trim() ||
          null,

        latitude:
          dto.latitude ??
          null,

        longitude:
          dto.longitude ??
          null,

        /*
         * Validation admin obligatoire
         */
        isVerified: false,

        verificationStatus:
          ProviderVerificationStatus.PENDING,

        rejectionReason: null,

        verifiedAt: null,

        verifiedById: null,

        wallet: {
          create: { balance: 0, reservedBalance: 0, currency: "XOF" },
        },
      },

      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
          },
        },
      },
    });
    await notifyProfileSubmitted(tx, created);
    return created;
    });
  }

  private assertCompleteProfile(profile: { jobTitle: string; category: string; city: string }) {
    if (![profile.jobTitle, profile.category, profile.city].every(value => typeof value === "string" && value.trim().length >= 2)) {
      throw new BadRequestException("Renseignez le métier, la catégorie et la ville.");
    }
  }

  /*
   * ============================================================
   * MON PROFIL
   * ============================================================
   */

  async getMyProfile(
    userId: string,
  ) {
    const profile =
      await this.prisma.providerProfile.findUnique({
        where: {
          userId,
        },

        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              role: true,
            },
          },

          wallet: true,
          activeWork: true,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        "Profil prestataire introuvable.",
      );
    }

    return profile;
  }

  /*
   * ============================================================
   * MODIFIER MON PROFIL
   * ============================================================
   */

  async updateMyProfile(
    userId: string,
    dto: UpdateProviderDto,
  ) {
    return this.prisma.$transaction(async tx => {
    const profile =
      await tx.providerProfile.findUnique({
        where: {
          userId,
        },
      });

    if (!profile) {
      throw new NotFoundException(
        "Profil prestataire introuvable.",
      );
    }

    /*
     * Si le profil était refusé,
     * toute correction le replace
     * automatiquement en attente.
     */
    this.assertCompleteProfile({
      jobTitle: dto.jobTitle === undefined ? profile.jobTitle : dto.jobTitle,
      category: dto.category === undefined ? profile.category : dto.category,
      city: dto.city === undefined ? profile.city : dto.city,
    });
    const wasIncomplete = ![profile.jobTitle, profile.category, profile.city].every(v => v.trim().length >= 2);
    const shouldResetVerification = wasIncomplete ||
      profile.verificationStatus === ProviderVerificationStatus.REJECTED;

    const updated = await tx.providerProfile.update({
      where: {
        userId,
      },

      data: {
        ...(dto.jobTitle !==
        undefined
          ? {
              jobTitle:
                dto.jobTitle.trim(),
            }
          : {}),

        ...(dto.category !==
        undefined
          ? {
              category:
                dto.category.trim(),
            }
          : {}),

        ...(dto.city !==
        undefined
          ? {
              city:
                dto.city.trim(),
            }
          : {}),

        ...(dto.district !==
        undefined
          ? {
              district:
                dto.district?.trim() ||
                null,
            }
          : {}),

        ...(dto.experience !==
        undefined
          ? {
              experience:
                dto.experience,
            }
          : {}),

        ...(dto.priceFrom !==
        undefined
          ? {
              priceFrom:
                dto.priceFrom,
            }
          : {}),

        ...(dto.description !==
        undefined
          ? {
              description:
                dto.description?.trim() ||
                null,
            }
          : {}),

        ...(dto.latitude !==
        undefined
          ? {
              latitude:
                dto.latitude,
            }
          : {}),

        ...(dto.longitude !==
        undefined
          ? {
              longitude:
                dto.longitude,
            }
          : {}),

        ...(shouldResetVerification
          ? {
              isVerified:
                false,

              verificationStatus:
                ProviderVerificationStatus.PENDING,

              rejectionReason:
                null,

              verifiedAt:
                null,

              verifiedById:
                null,
            }
          : {}),
      },

      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            role: true,
          },
        },
      },
    });
    if (shouldResetVerification) await notifyProfileSubmitted(tx, updated);
    return updated;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  }

  /*
   * ============================================================
   * RECHERCHE PUBLIQUE
   * ============================================================
   */

  async search(
    dto: SearchProvidersDto,
  ) {
    const page =
      dto.page || 1;

    const limit =
      dto.limit || 10;

    const q =
      dto.q?.trim();

    const category =
      dto.category?.trim();

    const city =
      dto.city?.trim();

    const hasLatitude =
      dto.latitude !==
      undefined;

    const hasLongitude =
      dto.longitude !==
      undefined;

    /*
     * Il faut les deux coordonnées.
     */
    if (
      hasLatitude !==
      hasLongitude
    ) {
      throw new BadRequestException(
        "La latitude et la longitude doivent être fournies ensemble.",
      );
    }

    const hasClientLocation =
      hasLatitude &&
      hasLongitude;

    const radiusKm =
      dto.radiusKm ?? 25;

    /*
     * ==========================================================
     * FILTRE PUBLIC
     * ==========================================================
     *
     * Un prestataire doit :
     *
     * - être validé
     * - être APPROVED
     * - avoir le solde disponible minimum
     */
    const where: Prisma.ProviderProfileWhereInput =
      {
        AND: [
          await this.publicVisibility(),

          q
            ? {
                OR: [
                  ...vulcanisateurProviderMatches(q),
                  {
                    jobTitle: {
                      contains: q,
                      mode:
                        "insensitive",
                    },
                  },

                  {
                    category: {
                      contains: q,
                      mode:
                        "insensitive",
                    },
                  },

                  {
                    city: {
                      contains: q,
                      mode:
                        "insensitive",
                    },
                  },

                  {
                    district: {
                      contains: q,
                      mode:
                        "insensitive",
                    },
                  },

                  {
                    description: {
                      contains: q,
                      mode:
                        "insensitive",
                    },
                  },

                  {
                    user: {
                      fullName: {
                        contains: q,
                        mode:
                          "insensitive",
                      },
                    },
                  },
                ],
              }
            : {},

          category
            ? {
                OR: [
                  { category: { contains: category, mode: "insensitive" } },
                  ...vulcanisateurProviderMatches(category),
                ],
              }
            : {},

          city
            ? {
                OR: [
                  {
                    city: {
                      contains:
                        city,

                      mode:
                        "insensitive",
                    },
                  },

                  {
                    district: {
                      contains:
                        city,

                      mode:
                        "insensitive",
                    },
                  },
                ],
              }
            : {},
        ],
      };

    /*
     * ==========================================================
     * SANS GEOLOCALISATION
     * ==========================================================
     */

    if (!hasClientLocation) {
      const skip =
        (page - 1) *
        limit;

      const [
        providers,
        total,
      ] =
        await this.prisma.$transaction([
          this.prisma.providerProfile.findMany({
            where,

            skip,

            take: limit,

            orderBy: [
              {
                rating:
                  "desc",
              },

              {
                missionsDone:
                  "desc",
              },

              {
                createdAt:
                  "desc",
              },
            ],

            include: {
              activeWork: { select: { providerId: true } },
              user: {
                select: {
                  id: true,
                  fullName: true,

                  role: true,
                },
              },
            },
          }),

          this.prisma.providerProfile.count({
            where,
          }),
        ]);

      return {
        data:
          providers.map(
            (provider) => ({
              ...this.withAvailability(provider),

              distanceKm:
                null,
            }),
          ),

        locationUsed:
          false,

        radiusKm:
          null,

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
     * ==========================================================
     * AVEC GEOLOCALISATION
     * ==========================================================
     *
     * On ne prend que les prestataires
     * ayant eux-mêmes enregistré
     * latitude + longitude.
     */
    const providers =
      await this.prisma.providerProfile.findMany({
        where: {
          AND: [
            where,

            {
              latitude: {
                not: null,
              },

              longitude: {
                not: null,
              },
            },
          ],
        },

        include: {
          activeWork: { select: { providerId: true } },
          user: {
            select: {
              id: true,
              fullName: true,

              role: true,
            },
          },
        },
      });

    /*
     * Calcul des distances.
     */
    const providersWithDistance =
      providers
        .map(
          (provider) => {
            /*
             * Prisma sait déjà que ces
             * valeurs ne sont pas null
             * grâce au where.
             *
             * Mais TypeScript conserve
             * le type nullable.
             */
            if (
              provider.latitude ===
                null ||
              provider.longitude ===
                null
            ) {
              return null;
            }

            const distanceKm =
              this.calculateDistanceKm(
                dto.latitude!,
                dto.longitude!,
                provider.latitude,
                provider.longitude,
              );

            return {
              ...this.withAvailability(provider),

              distanceKm:
                Number(
                  distanceKm.toFixed(
                    2,
                  ),
                ),
            };
          },
        )
        .filter(
          (
            provider,
          ): provider is NonNullable<
            typeof provider
          > =>
            provider !==
            null,
        );

    /*
     * Rayon.
     */
    const nearbyProviders =
      providersWithDistance.filter(
        (provider) =>
          provider.distanceKm <=
          radiusKm,
      );

    /*
     * Tri principal :
     * plus proche en premier.
     *
     * En cas de distance identique :
     * meilleure note.
     */
    nearbyProviders.sort(
      (a, b) => {
        if (
          a.distanceKm !==
          b.distanceKm
        ) {
          return (
            a.distanceKm -
            b.distanceKm
          );
        }

        return (
          Number(b.rating) -
          Number(a.rating)
        );
      },
    );

    /*
     * Pagination après calcul
     * des distances.
     */
    const total =
      nearbyProviders.length;

    const start =
      (page - 1) *
      limit;

    const end =
      start + limit;

    const paginatedProviders =
      nearbyProviders.slice(
        start,
        end,
      );

    return {
      data:
        paginatedProviders,

      locationUsed:
        true,

      radiusKm,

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
   * LISTE PUBLIQUE
   * ============================================================
   */

  async findAll() {
    const providers = await this.prisma.providerProfile.findMany({
      where: await this.publicVisibility(),

      orderBy: [
        {
          rating: "desc",
        },

        {
          missionsDone:
            "desc",
        },

        {
          createdAt:
            "desc",
        },
      ],

      include: {
        activeWork: { select: { providerId: true } },
        user: {
          select: {
            id: true,
            fullName: true,

          },
        },
      },
    });
    return providers.map((provider) => this.withAvailability(provider));
  }

  /*
   * ============================================================
   * DETAIL PUBLIC
   * ============================================================
   */

  async findOne(
    id: string,
  ) {
    const profile =
      await this.prisma.providerProfile.findFirst({
        where: { AND: [{ id }, await this.publicVisibility()] },

        include: {
          activeWork: { select: { providerId: true } },
          user: {
            select: {
              id: true,
              fullName: true,


            },
          },
        },
      });

    if (!profile) {
      throw new NotFoundException(
        "Prestataire introuvable ou actuellement indisponible.",
      );
    }

    return this.withAvailability(profile);
  }
}