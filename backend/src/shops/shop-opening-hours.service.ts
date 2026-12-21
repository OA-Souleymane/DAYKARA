
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import {
  Prisma,
  UserRole,
  ShopVerificationStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

import {
  ShopOpeningHourDto,
} from './dto/shop-opening-hour.dto';

import {
  SetShopOpeningHoursDto,
} from './dto/set-shop-opening-hours.dto';

import {
  UpdateShopOpeningHourDto,
} from './dto/update-shop-opening-hour.dto';

// =====================================================
// CONSTANTES
// =====================================================

const TIMEZONE = 'Africa/Bamako';

const MINUTES_PER_DAY = 1440;
const MINUTES_PER_WEEK = 10080;

const DAY_LABELS = [
  'Lundi',
  'Mardi',
  'Mercredi',
  'Jeudi',
  'Vendredi',
  'Samedi',
  'Dimanche',
];

// =====================================================
// TYPES
// =====================================================

type OpeningHour = {
  dayOfWeek: number;
  opensAt: string | null;
  closesAt: string | null;
  isClosed: boolean;
};

type OpeningInterval = {
  start: number;
  end: number;
  hour: OpeningHour;
};

type OpeningStatus =
  | 'OPEN'
  | 'CLOSED'
  | 'UNKNOWN';

@Injectable()
export class ShopOpeningHoursService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // =====================================================
  // VÉRIFIER LA VISIBILITÉ PUBLIQUE D'UNE BOUTIQUE
  // =====================================================

  private async checkPublicShop(
    shopId: string,
  ) {
    const shop = await this.prisma.shop.findFirst({
      where: {
        id: shopId,

        isActive: true,

        verificationStatus:
          ShopVerificationStatus.APPROVED,

        category: {
          isActive: true,
        },
      },

      select: {
        id: true,
        name: true,
      },
    });

    if (!shop) {
      throw new NotFoundException(
        'Boutique introuvable ou indisponible.',
      );
    }

    return shop;
  }

  // =====================================================
  // VÉRIFIER LES DROITS DE GESTION
  // =====================================================

  private async checkShopAccess(
    shopId: string,
    userId: string,
    db: Prisma.TransactionClient = this.prisma,
  ) {
    if (!userId) {
      throw new ForbiddenException(
        'Authentification obligatoire.',
      );
    }

    const user = await db.user.findUnique({
      where: {
        id: userId,
      },

      select: {
        id: true,
        role: true,
      },
    });

    if (!user) {
      throw new ForbiddenException(
        'Utilisateur non autorisé.',
      );
    }

    const shop = await db.shop.findUnique({
      where: {
        id: shopId,
      },

      select: {
        id: true,
        name: true,
        ownerId: true,
        verificationStatus: true,
        isActive: true,
      },
    });

    if (!shop) {
      throw new NotFoundException(
        'Boutique introuvable.',
      );
    }

    const isAdmin =
      user.role === UserRole.ADMIN;

    if (
      !isAdmin &&
      shop.ownerId !== userId
    ) {
      throw new ForbiddenException(
        "Vous n'êtes pas autorisé à gérer cette boutique.",
      );
    }

    if (
      !isAdmin &&
      shop.verificationStatus ===
        ShopVerificationStatus.SUSPENDED
    ) {
      throw new ForbiddenException(
        'Cette boutique est suspendue.',
      );
    }

    return {
      shop,
      isAdmin,
    };
  }

  // =====================================================
  // TRANSACTION AVEC GESTION DES CONFLITS
  // =====================================================

  private async runTransaction<T>(
    operation: (
      tx: Prisma.TransactionClient,
    ) => Promise<T>,
  ): Promise<T> {
    const maxAttempts = 3;

    for (
      let attempt = 1;
      attempt <= maxAttempts;
      attempt++
    ) {
      try {
        return await this.prisma.$transaction(
          operation,
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.Serializable,
          },
        );
      } catch (error) {
        const isConflict =
          error instanceof
            Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034';

        if (!isConflict) {
          throw error;
        }

        if (attempt === maxAttempts) {
          throw new BadRequestException(
            'Les horaires ont été modifiés simultanément. Veuillez réessayer.',
          );
        }
      }
    }

    throw new BadRequestException(
      "Impossible d'enregistrer les horaires.",
    );
  }

  // =====================================================
  // VALIDER LE JOUR DE LA SEMAINE
  // =====================================================

  private validateDay(
    dayOfWeek: number,
  ) {
    if (
      !Number.isInteger(dayOfWeek) ||
      dayOfWeek < 1 ||
      dayOfWeek > 7
    ) {
      throw new BadRequestException(
        'Le jour doit être compris entre 1 et 7.',
      );
    }
  }

  // =====================================================
  // CONVERTIR UNE HEURE EN MINUTES
  // =====================================================

  private timeToMinutes(
    time: string,
  ): number {
    if (
      typeof time !== 'string' ||
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)
    ) {
      throw new BadRequestException(
        'Les heures doivent respecter le format HH:mm.',
      );
    }

    const [hours, minutes] =
      time.split(':').map(Number);

    return hours * 60 + minutes;
  }

  // =====================================================
  // NORMALISER LES HORAIRES
  // =====================================================

  private normalizeHour(
    hour: ShopOpeningHourDto | OpeningHour,
  ): OpeningHour {
    this.validateDay(
      hour.dayOfWeek,
    );

    if (
      typeof hour.isClosed !== 'boolean'
    ) {
      throw new BadRequestException(
        'Le statut de fermeture est obligatoire.',
      );
    }

    // Jour fermé

    if (hour.isClosed) {
      return {
        dayOfWeek: hour.dayOfWeek,
        opensAt: null,
        closesAt: null,
        isClosed: true,
      };
    }

    // Jour ouvert

    if (
      !hour.opensAt ||
      !hour.closesAt
    ) {
      throw new BadRequestException(
        `Les horaires du ${
          DAY_LABELS[hour.dayOfWeek - 1]
        } sont obligatoires.`,
      );
    }

    const opensAt =
      this.timeToMinutes(
        hour.opensAt,
      );

    const closesAt =
      this.timeToMinutes(
        hour.closesAt,
      );

    if (opensAt === closesAt) {
      throw new BadRequestException(
        `Les heures d'ouverture et de fermeture du ${
          DAY_LABELS[hour.dayOfWeek - 1]
        } doivent être différentes.`,
      );
    }

    return {
      dayOfWeek: hour.dayOfWeek,

      opensAt: hour.opensAt,
      closesAt: hour.closesAt,

      isClosed: false,
    };
  }

  // =====================================================
  // CONSTRUIRE LES INTERVALLES HEBDOMADAIRES
  // =====================================================

  private buildIntervals(
    hours: OpeningHour[],
  ): OpeningInterval[] {
    const intervals: OpeningInterval[] = [];

    for (const item of hours) {
      const hour =
        this.normalizeHour(item);

      if (
        hour.isClosed ||
        !hour.opensAt ||
        !hour.closesAt
      ) {
        continue;
      }

      const openingMinutes =
        this.timeToMinutes(
          hour.opensAt,
        );

      const closingMinutes =
        this.timeToMinutes(
          hour.closesAt,
        );

      const dayStart =
        (hour.dayOfWeek - 1) *
        MINUTES_PER_DAY;

      const start =
        dayStart + openingMinutes;

      let end =
        dayStart + closingMinutes;

      // Fermeture après minuit

      if (
        closingMinutes < openingMinutes
      ) {
        end += MINUTES_PER_DAY;
      }

      intervals.push({
        start,
        end,
        hour,
      });
    }

    return intervals.sort(
      (a, b) => a.start - b.start,
    );
  }

  // =====================================================
  // VÉRIFIER LES CHEVAUCHEMENTS
  // =====================================================

  private validateOverlaps(
    hours: OpeningHour[],
  ) {
    const intervals =
      this.buildIntervals(hours);

    if (intervals.length === 0) {
      return;
    }

    // Ajouter la semaine suivante pour détecter
    // également les chevauchements dimanche/lundi.

    const extended = [
      ...intervals,

      ...intervals.map(
        (interval) => ({
          ...interval,

          start:
            interval.start +
            MINUTES_PER_WEEK,

          end:
            interval.end +
            MINUTES_PER_WEEK,
        }),
      ),
    ].sort(
      (a, b) => a.start - b.start,
    );

    for (
      let i = 0;
      i < extended.length - 1;
      i++
    ) {
      const current = extended[i];

      const next = extended[i + 1];

      if (
        current.end > next.start
      ) {
        throw new BadRequestException(
          `Les horaires du ${
            DAY_LABELS[
              current.hour.dayOfWeek - 1
            ]
          } chevauchent ceux du ${
            DAY_LABELS[
              next.hour.dayOfWeek - 1
            ]
          }.`,
        );
      }
    }
  }

  // =====================================================
  // FORMATAGE DES HORAIRES
  // =====================================================

  private formatHours(
    hours: OpeningHour[],
  ) {
    return Array.from(
      { length: 7 },
      (_, index) => {
        const dayOfWeek = index + 1;

        const hour = hours.find(
          (item) =>
            item.dayOfWeek === dayOfWeek,
        );

        const opensAt =
          hour?.opensAt ?? null;

        const closesAt =
          hour?.closesAt ?? null;

        const isClosed =
          hour?.isClosed ?? null;

        const closesNextDay =
          isClosed === false &&
          opensAt !== null &&
          closesAt !== null &&
          closesAt < opensAt;

        return {
          dayOfWeek,

          dayLabel: DAY_LABELS[index],

          opensAt,
          closesAt,
          isClosed,

          isConfigured:
            hour !== undefined,

          closesNextDay,
        };
      },
    );
  }

  // =====================================================
  // RÉCUPÉRER L'HEURE ACTUELLE AU MALI
  // =====================================================

  private getLocalTime(
    now: Date,
  ) {
    const formatter =
      new Intl.DateTimeFormat(
        'en-GB',
        {
          timeZone: TIMEZONE,

          weekday: 'short',

          year: 'numeric',
          month: '2-digit',
          day: '2-digit',

          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',

          hourCycle: 'h23',
        },
      );

    const parts =
      formatter.formatToParts(now);

    const getPart = (
      type: string,
    ) =>
      parts.find(
        (part) => part.type === type,
      )?.value ?? '';

    const weekdays:
      Record<string, number> = {
        Mon: 1,
        Tue: 2,
        Wed: 3,
        Thu: 4,
        Fri: 5,
        Sat: 6,
        Sun: 7,
      };

    const dayOfWeek =
      weekdays[getPart('weekday')];

    const hour =
      Number(getPart('hour'));

    const minute =
      Number(getPart('minute'));

    const second =
      Number(getPart('second'));

    const minuteOfWeek =
      (dayOfWeek - 1) *
        MINUTES_PER_DAY +
      hour * 60 +
      minute +
      second / 60 +
      now.getMilliseconds() / 60000;

    return {
      dayOfWeek,

      dayLabel:
        DAY_LABELS[dayOfWeek - 1],

      currentTime:
        `${getPart('hour')}:${getPart('minute')}`,

      minuteOfWeek,
    };
  }

  // =====================================================
  // CONVERTIR UN INTERVALLE EN DATE ISO
  // =====================================================

  private toIsoDate(
    now: Date,
    differenceInMinutes: number,
  ): string {
    return new Date(
      now.getTime() +
        Math.round(
          differenceInMinutes * 60000,
        ),
    ).toISOString();
  }

  // =====================================================
  // CALCULER LE STATUT D'OUVERTURE
  // =====================================================

  calculateOpeningStatus(
    hours: OpeningHour[],
    now = new Date(),
  ) {
    const local =
      this.getLocalTime(now);

    const today = hours.find(
      (hour) =>
        hour.dayOfWeek ===
        local.dayOfWeek,
    );

    const previousDay =
      local.dayOfWeek === 1
        ? 7
        : local.dayOfWeek - 1;

    const yesterday = hours.find(
      (hour) =>
        hour.dayOfWeek === previousDay,
    );

    const base = {
      dayOfWeek: local.dayOfWeek,

      dayLabel: local.dayLabel,

      currentTime: local.currentTime,

      timezone: TIMEZONE,

      opensAt:
        today?.opensAt ?? null,

      closesAt:
        today?.closesAt ?? null,

      closesNextDay: false,

      closingSoon: false,

      minutesUntilClosing:
        null as number | null,

      minutesUntilOpening:
        null as number | null,

      nextOpeningAt:
        null as string | null,

      nextOpeningDay:
        null as string | null,

      nextOpeningTime:
        null as string | null,

      closingAt:
        null as string | null,
    };

    // Aucun horaire enregistré

    if (hours.length === 0) {
      return {
        ...base,

        status:
          'UNKNOWN' as OpeningStatus,

        isOpen: null,

        message:
          'Horaires non renseignés.',
      };
    }

    const intervals =
      this.buildIntervals(hours);

    // Semaine précédente, actuelle et suivante.
    // Permet de gérer le passage dimanche/lundi.

    const extended = [
      ...intervals.map(
        (interval) => ({
          ...interval,

          start:
            interval.start -
            MINUTES_PER_WEEK,

          end:
            interval.end -
            MINUTES_PER_WEEK,
        }),
      ),

      ...intervals,

      ...intervals.map(
        (interval) => ({
          ...interval,

          start:
            interval.start +
            MINUTES_PER_WEEK,

          end:
            interval.end +
            MINUTES_PER_WEEK,
        }),
      ),
    ].sort(
      (a, b) => a.start - b.start,
    );

    const currentMinute =
      local.minuteOfWeek;

    const activeIndex =
      extended.findIndex(
        (interval) =>
          currentMinute >=
            interval.start &&
          currentMinute <
            interval.end,
      );

    // =================================================
    // BOUTIQUE OUVERTE
    // =================================================

    if (activeIndex !== -1) {
      const active =
        extended[activeIndex];

      let closingInterval = active;

      // Fusionner les intervalles consécutifs
      // lorsque la boutique ne ferme pas entre eux.

      for (
        let i = activeIndex + 1;
        i < extended.length;
        i++
      ) {
        if (
          extended[i].start ===
          closingInterval.end
        ) {
          closingInterval =
            extended[i];
        } else {
          break;
        }
      }

      const remaining =
        closingInterval.end -
        currentMinute;

      const minutesUntilClosing =
        Math.ceil(remaining);

      const closesAt =
        closingInterval.hour.closesAt;

      const closesNextDay =
        Math.floor(
          closingInterval.end /
            MINUTES_PER_DAY,
        ) >
        Math.floor(
          currentMinute /
            MINUTES_PER_DAY,
        );

      return {
        ...base,

        status:
          'OPEN' as OpeningStatus,

        isOpen: true,

        opensAt:
          active.hour.opensAt,

        closesAt,

        closesNextDay,

        closingSoon:
          remaining <= 30,

        minutesUntilClosing,

        closingAt:
          this.toIsoDate(
            now,
            remaining,
          ),

        message:
          `Ouvert · Ferme à ${closesAt}${
            closesNextDay
              ? ' (jour suivant)'
              : ''
          }`,
      };
    }

    // =================================================
    // HORAIRES PARTIELLEMENT CONFIGURÉS
    // =================================================

    // Si la veille n'est pas renseignée,
    // une ouverture après minuit reste possible.

    if (!today || !yesterday) {
      return {
        ...base,

        status:
          'UNKNOWN' as OpeningStatus,

        isOpen: null,

        message:
          'Horaires incomplets.',
      };
    }

    // =================================================
    // BOUTIQUE FERMÉE
    // =================================================

    const next = extended.find(
      (interval) =>
        interval.start > currentMinute,
    );

    // Si la semaine est incomplète, on ne peut pas
    // garantir la date de la prochaine ouverture.

    const isWeekConfigured =
      new Set(
        hours.map(
          (hour) => hour.dayOfWeek,
        ),
      ).size === 7;

    if (!next || !isWeekConfigured) {
      return {
        ...base,

        status:
          'CLOSED' as OpeningStatus,

        isOpen: false,

        message: 'Fermé',
      };
    }

    const remaining =
      next.start - currentMinute;

    const minutesUntilOpening =
      Math.ceil(remaining);

    const nextOpeningDay =
      DAY_LABELS[
        next.hour.dayOfWeek - 1
      ];

    const nextOpeningTime =
      next.hour.opensAt;

    const nextOpeningAt =
      this.toIsoDate(
        now,
        remaining,
      );

    const isSameDay =
      Math.floor(
        next.start /
          MINUTES_PER_DAY,
      ) ===
      Math.floor(
        currentMinute /
          MINUTES_PER_DAY,
      );

    return {
      ...base,

      status:
        'CLOSED' as OpeningStatus,

      isOpen: false,

      minutesUntilOpening,

      nextOpeningAt,

      nextOpeningDay,

      nextOpeningTime,

      message: isSameDay
        ? `Fermé · Ouvre à ${nextOpeningTime}`
        : `Fermé · Ouvre ${
            nextOpeningDay.toLowerCase()
          } à ${nextOpeningTime}`,
    };
  }

  // =====================================================
  // HORAIRES PUBLICS D'UNE BOUTIQUE
  // =====================================================

  async findOpeningHours(
    shopId: string,
  ) {
    const shop =
      await this.checkPublicShop(
        shopId,
      );

    const hours =
      await this.prisma.shopOpeningHour.findMany({
        where: {
          shopId,
        },

        orderBy: {
          dayOfWeek: 'asc',
        },
      });

    return {
      shopId: shop.id,

      shopName: shop.name,

      timezone: TIMEZONE,

      isConfigured:
        hours.length === 7,

      hours:
        this.formatHours(hours),

      openingStatus:
        this.calculateOpeningStatus(
          hours,
        ),
    };
  }

  // =====================================================
  // STATUT PUBLIC D'OUVERTURE
  // =====================================================

  async findOpeningStatus(
    shopId: string,
  ) {
    await this.checkPublicShop(
      shopId,
    );

    const hours =
      await this.prisma.shopOpeningHour.findMany({
        where: {
          shopId,
        },

        orderBy: {
          dayOfWeek: 'asc',
        },
      });

    return {
      shopId,

      ...this.calculateOpeningStatus(
        hours,
      ),
    };
  }

  // =====================================================
  // HORAIRES POUR LE PROPRIÉTAIRE / ADMIN
  // =====================================================

  async findManagedOpeningHours(
    shopId: string,
    userId: string,
  ) {
    const { shop } =
      await this.checkShopAccess(
        shopId,
        userId,
      );

    const hours =
      await this.prisma.shopOpeningHour.findMany({
        where: {
          shopId,
        },

        orderBy: {
          dayOfWeek: 'asc',
        },
      });

    return {
      shopId: shop.id,

      shopName: shop.name,

      timezone: TIMEZONE,

      isConfigured:
        hours.length === 7,

      hours:
        this.formatHours(hours),

      openingStatus:
        this.calculateOpeningStatus(
          hours,
        ),
    };
  }

  // =====================================================
  // CONFIGURER TOUTE LA SEMAINE
  // =====================================================

  async setOpeningHours(
    shopId: string,
    dto: SetShopOpeningHoursDto,
    userId: string,
  ) {
    if (
      !Array.isArray(dto.hours) ||
      dto.hours.length !== 7
    ) {
      throw new BadRequestException(
        'Les horaires des sept jours doivent être renseignés.',
      );
    }

    const hours = dto.hours.map(
      (hour) =>
        this.normalizeHour(hour),
    );

    const uniqueDays = new Set(
      hours.map(
        (hour) => hour.dayOfWeek,
      ),
    );

    if (uniqueDays.size !== 7) {
      throw new BadRequestException(
        'Chaque jour doit être renseigné une seule fois.',
      );
    }

    this.validateOverlaps(hours);

    const savedHours =
      await this.runTransaction(
        async (tx) => {
          await this.checkShopAccess(
            shopId,
            userId,
            tx,
          );

          // Mettre à jour les horaires existants
          // ou créer les horaires manquants.

          for (const hour of hours) {
            await tx.shopOpeningHour.upsert({
              where: {
                shopId_dayOfWeek: {
                  shopId,

                  dayOfWeek:
                    hour.dayOfWeek,
                },
              },

              create: {
                shopId,

                ...hour,
              },

              update: {
                opensAt:
                  hour.opensAt,

                closesAt:
                  hour.closesAt,

                isClosed:
                  hour.isClosed,
              },
            });
          }

          return tx.shopOpeningHour.findMany({
            where: {
              shopId,
            },

            orderBy: {
              dayOfWeek: 'asc',
            },
          });
        },
      );

    return {
      message:
        'Horaires enregistrés avec succès.',

      shopId,

      isConfigured: true,

      timezone: TIMEZONE,

      hours:
        this.formatHours(
          savedHours,
        ),

      openingStatus:
        this.calculateOpeningStatus(
          savedHours,
        ),
    };
  }

  // =====================================================
  // MODIFIER LES HORAIRES D'UNE JOURNÉE
  // =====================================================

  async updateOpeningHour(
    shopId: string,
    dayOfWeek: number,
    dto: UpdateShopOpeningHourDto,
    userId: string,
  ) {
    this.validateDay(dayOfWeek);

    const savedHours =
      await this.runTransaction(
        async (tx) => {
          await this.checkShopAccess(
            shopId,
            userId,
            tx,
          );

          const existingHours =
            await tx.shopOpeningHour.findMany({
              where: {
                shopId,
              },
            });

          const existing =
            existingHours.find(
              (hour) =>
                hour.dayOfWeek ===
                dayOfWeek,
            );

          const hour =
            this.normalizeHour({
              dayOfWeek,

              isClosed:
                dto.isClosed ??
                existing?.isClosed ??
                false,

              opensAt:
                dto.opensAt !== undefined
                  ? dto.opensAt
                  : existing?.opensAt ??
                    null,

              closesAt:
                dto.closesAt !== undefined
                  ? dto.closesAt
                  : existing?.closesAt ??
                    null,
            });

          const allHours = [
            ...existingHours.filter(
              (item) =>
                item.dayOfWeek !==
                dayOfWeek,
            ),

            hour,
          ];

          this.validateOverlaps(
            allHours,
          );

          await tx.shopOpeningHour.upsert({
            where: {
              shopId_dayOfWeek: {
                shopId,
                dayOfWeek,
              },
            },

            create: {
              shopId,
              ...hour,
            },

            update: {
              opensAt:
                hour.opensAt,

              closesAt:
                hour.closesAt,

              isClosed:
                hour.isClosed,
            },
          });

          return tx.shopOpeningHour.findMany({
            where: {
              shopId,
            },

            orderBy: {
              dayOfWeek: 'asc',
            },
          });
        },
      );

    return {
      message:
        'Horaire modifié avec succès.',

      shopId,

      isConfigured:
        savedHours.length === 7,

      timezone: TIMEZONE,

      hours:
        this.formatHours(
          savedHours,
        ),

      openingStatus:
        this.calculateOpeningStatus(
          savedHours,
        ),
    };
  }

  // =====================================================
  // SUPPRIMER TOUS LES HORAIRES
  // =====================================================

  async deleteOpeningHours(
    shopId: string,
    userId: string,
  ) {
    const result =
      await this.runTransaction(
        async (tx) => {
          await this.checkShopAccess(
            shopId,
            userId,
            tx,
          );

          return tx.shopOpeningHour.deleteMany({
            where: {
              shopId,
            },
          });
        },
      );

    return {
      message:
        'Horaires supprimés avec succès.',

      shopId,

      deletedCount:
        result.count,

      isConfigured: false,

      timezone: TIMEZONE,

      hours:
        this.formatHours([]),

      openingStatus:
        this.calculateOpeningStatus([]),
    };
  }
}
