import { vulcanisateurProviderMatches } from "./category-aliases";
import { getMissionCategoryFilters } from "../missions/mission-category-filter";
import {
  BadRequestException,
  Injectable,
} from "@nestjs/common";
import {
  MissionStatus,
  Prisma,
  ProviderVerificationStatus,
  UserRole,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";
import { GlobalSearchDto } from "./dto/global-search.dto";

type SuggestionType =
  | "PROVIDER"
  | "MISSION"
  | "PROFESSION"
  | "CATEGORY"
  | "CITY";

type SearchSuggestion = {
  id?: string;
  type: SuggestionType;
  label: string;
  subtitle: string;
  value: string;
};

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  private withAvailability<T extends { activeWork: { providerId: string } | null }>(provider: T) {
    const { activeWork, ...publicProvider } = provider;
    const hasActiveWork = activeWork !== null;
    return {
      ...publicProvider,
      hasActiveWork,
      isAvailable: !hasActiveWork,
      availabilityStatus: hasActiveWork ? ("BUSY" as const) : ("AVAILABLE" as const),
    };
  }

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

  async globalSearch(
    dto: GlobalSearchDto,
  ) {
    const q =
      dto.q?.trim();

    const category =
      dto.category?.trim();

    const city =
      dto.city?.trim();

    const limit =
      dto.limit || 20;

    const hasLatitude =
      dto.latitude !==
      undefined;

    const hasLongitude =
      dto.longitude !==
      undefined;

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

    const settings = await this.prisma.platformSettings.findUnique({
      where: { id: "global" },
    });
    const minimum = Math.max(1, settings?.minimumWalletBalance ?? 2000);
    const eligibleWallets = await this.prisma.$queryRaw<{ providerId: string }[]>`
      SELECT "providerId" FROM "ProviderWallet"
      WHERE "balance" - "reservedBalance" >= ${minimum}
        AND "reservedBalance" >= 0
        AND "balance" >= "reservedBalance"
    `;

    const providerWhere: Prisma.ProviderProfileWhereInput =
      {
        AND: [
          {
            isHidden: false,
            isVerified: true,

            verificationStatus:
              ProviderVerificationStatus.APPROVED,

            id: { in: eligibleWallets.map(wallet => wallet.providerId) },
            user: { role: UserRole.PROVIDER },
          },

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

    const { queryCategory, selectedCategory } = await getMissionCategoryFilters(
      this.prisma, q, category, { status: MissionStatus.PUBLISHED },
    );

    const missionWhere: Prisma.MissionWhereInput =
      {
        AND: [
          {
            status:
              MissionStatus.PUBLISHED,
          },

          q
            ? {
                OR: [
                  {
                    title: {
                      contains: q,
                      mode:
                        "insensitive",
                    },
                  },

                  queryCategory,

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
                ],
              }
            : {},

          selectedCategory,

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
     * =========================================================
     * MISSIONS
     * =========================================================
     */

    const [
      missions,
      missionsCount,
    ] =
      await this.prisma.$transaction([
        this.prisma.mission.findMany({
          where:
            missionWhere,

          take:
            limit,

          orderBy: {
            createdAt:
              "desc",
          },

          include: {
            client: {
              select: {
                id: true,
                fullName: true,


              },
            },

            assignedProvider: { select: { id: true, user: { select: { id: true, fullName: true } } } },
          },
        }),

        this.prisma.mission.count({
          where:
            missionWhere,
        }),
      ]);

    /*
     * =========================================================
     * PRESTATAIRES SANS LOCALISATION CLIENT
     * =========================================================
     */

    let providers: any[] = [];
    let providersCount = 0;

    if (!hasClientLocation) {
      const [
        publicProviders,
        totalProviders,
      ] =
        await this.prisma.$transaction([
          this.prisma.providerProfile.findMany({
            where:
              providerWhere,

            take:
              limit,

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

            select: {
              id: true, userId: true, jobTitle: true, category: true,
              city: true, district: true, experience: true, priceFrom: true,
              description: true, latitude: true, longitude: true,
              isVerified: true, verificationStatus: true, missionsDone: true,
              rating: true, createdAt: true, updatedAt: true,
              activeWork: { select: { providerId: true } },
              user: { select: { id: true, fullName: true, role: true } },
            },
          }),

          this.prisma.providerProfile.count({
            where:
              providerWhere,
          }),
        ]);

      providers =
        publicProviders.map(
          (provider) => ({
            ...this.withAvailability(provider),
            distanceKm:
              null,
          }),
        );

      providersCount =
        totalProviders;
    } else {
      /*
       * =======================================================
       * PRESTATAIRES AVEC LOCALISATION CLIENT
       * =======================================================
       */

      const locatedProviders =
        await this.prisma.providerProfile.findMany({
          where: {
            AND: [
              providerWhere,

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

          select: {
              id: true, userId: true, jobTitle: true, category: true,
              city: true, district: true, experience: true, priceFrom: true,
              description: true, latitude: true, longitude: true,
              isVerified: true, verificationStatus: true, missionsDone: true,
              rating: true, createdAt: true, updatedAt: true,
              activeWork: { select: { providerId: true } },
              user: { select: { id: true, fullName: true, role: true } },
            },
        });

      const withDistance =
        locatedProviders
          .map(
            (provider) => {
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

      const nearby =
        withDistance.filter(
          (provider) =>
            provider.distanceKm <=
            radiusKm,
        );

      nearby.sort(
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

          if (
            Number(b.rating) !==
            Number(a.rating)
          ) {
            return (
              Number(b.rating) -
              Number(a.rating)
            );
          }

          return (
            new Date(
              b.createdAt,
            ).getTime() -
            new Date(
              a.createdAt,
            ).getTime()
          );
        },
      );

      providersCount =
        nearby.length;

      providers =
        nearby.slice(
          0,
          limit,
        );
    }

    /*
     * =========================================================
     * SUGGESTIONS
     * =========================================================
     */

    const suggestions: SearchSuggestion[] =
      [];

    const addSuggestion = (
      suggestion: SearchSuggestion,
    ) => {
      const exists =
        suggestions.some(
          (item) =>
            item.type ===
              suggestion.type &&
            item.value.toLocaleLowerCase(
              "fr-FR",
            ) ===
              suggestion.value.toLocaleLowerCase(
                "fr-FR",
              ),
        );

      if (!exists) {
        suggestions.push(
          suggestion,
        );
      }
    };

    providers.forEach(
      (provider) => {
        addSuggestion({
          id: provider.id,

          type:
            "PROVIDER",

          label:
            provider.user.fullName,

          subtitle:
            provider.distanceKm !==
            null &&
            provider.distanceKm !==
              undefined
              ? `${provider.jobTitle} • ${provider.distanceKm} km`
              : provider.jobTitle,

          value:
            provider.user.fullName,
        });

        addSuggestion({
          type:
            "PROFESSION",

          label:
            provider.jobTitle,

          subtitle:
            "Métier",

          value:
            provider.jobTitle,
        });

        addSuggestion({
          type:
            "CATEGORY",

          label:
            provider.category,

          subtitle:
            "Catégorie",

          value:
            provider.category,
        });

        addSuggestion({
          type:
            "CITY",

          label:
            provider.city,

          subtitle:
            "Ville",

          value:
            provider.city,
        });
      },
    );

    missions.forEach(
      (mission) => {
        addSuggestion({
          id:
            mission.id,

          type:
            "MISSION",

          label:
            mission.title,

          subtitle:
            `Mission à ${mission.city}`,

          value:
            mission.title,
        });

        addSuggestion({
          type:
            "CATEGORY",

          label:
            mission.category,

          subtitle:
            "Catégorie",

          value:
            mission.category,
        });

        addSuggestion({
          type:
            "CITY",

          label:
            mission.city,

          subtitle:
            "Ville",

          value:
            mission.city,
        });
      },
    );

    return {
      providers,
      missions,

      suggestions:
        suggestions.slice(
          0,
          10,
        ),

      locationUsed:
        Boolean(
          hasClientLocation,
        ),

      radiusKm:
        hasClientLocation
          ? radiusKm
          : null,

      meta: {
        providersCount,

        missionsCount,

        total:
          providersCount +
          missionsCount,
      },
    };
  }

  async getSuggestions(
    dto: GlobalSearchDto,
  ) {
    if (
      !dto.q?.trim() ||
      dto.q.trim().length <
        2
    ) {
      return {
        suggestions: [],
      };
    }

    const result =
      await this.globalSearch({
        ...dto,

        /*
         * Les suggestions n'ont pas
         * besoin d'une grosse liste.
         */
        limit: Math.min(
          dto.limit || 5,
          10,
        ),
      });

    return {
      suggestions:
        result.suggestions,
    };
  }
}