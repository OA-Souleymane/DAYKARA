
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
  CreateShopPromotionDto,
} from './dto/create-shop-promotion.dto';

import {
  UpdateShopPromotionDto,
} from './dto/update-shop-promotion.dto';

import {
  SearchShopPromotionsDto,
  PromotionSortBy,
} from './dto/search-shop-promotions.dto';

// =====================================================
// INFORMATIONS PUBLIQUES DES PROMOTIONS
// =====================================================

const publicPromotionSelect = {
  id: true,
  title: true,
  description: true,
  imageUrl: true,

  discountPercent: true,
  oldPrice: true,
  newPrice: true,

  startsAt: true,
  endsAt: true,
  isActive: true,

  createdAt: true,
  updatedAt: true,

  shop: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,
      coverUrl: true,

      phone: true,
      whatsapp: true,
      email: true,
      website: true,

      country: true,
      city: true,
      district: true,
      address: true,

      latitude: true,
      longitude: true,

      offersSales: true,
      offersRental: true,
      offersDelivery: true,
      offersWholesale: true,

      verificationStatus: true,

      category: {
        select: {
          id: true,
          name: true,
          icon: true,
          color: true,
        },
      },
    },
  },
} satisfies Prisma.ShopPromotionSelect;

// =====================================================
// STATUTS CALCULÉS DES PROMOTIONS
// =====================================================

type PromotionStatus =
  | 'SCHEDULED'
  | 'ACTIVE'
  | 'EXPIRED'
  | 'DISABLED';

@Injectable()
export class ShopPromotionsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // =====================================================
  // CONDITIONS DE VISIBILITÉ PUBLIQUE
  // =====================================================

  private publicPromotionWhere(
    now: Date,
  ): Prisma.ShopPromotionWhereInput {
    return {
      isActive: true,

      startsAt: {
        lte: now,
      },

      endsAt: {
        gt: now,
      },

      shop: {
        isActive: true,

        verificationStatus:
          ShopVerificationStatus.APPROVED,

        category: {
          isActive: true,
        },
      },
    };
  }

  // =====================================================
  // VÉRIFIER LES DROITS SUR UNE BOUTIQUE
  // =====================================================

  private async checkShopAccess(
    shopId: string,
    userId: string,
  ) {
    if (!userId) {
      throw new ForbiddenException(
        'Authentification obligatoire.',
      );
    }

    const user = await this.prisma.user.findUnique({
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

    const shop = await this.prisma.shop.findUnique({
      where: {
        id: shopId,
      },

      select: {
        id: true,
        ownerId: true,
        isActive: true,
        verificationStatus: true,
      },
    });

    if (!shop) {
      throw new NotFoundException(
        'Boutique introuvable.',
      );
    }

    const isAdmin =
      user.role === UserRole.ADMIN;

    if (!isAdmin && shop.ownerId !== userId) {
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
  // VÉRIFIER LES DROITS SUR UNE PROMOTION
  // =====================================================

  private async checkPromotionAccess(
    id: string,
    userId: string,
  ) {
    const promotion =
      await this.prisma.shopPromotion.findUnique({
        where: {
          id,
        },
      });

    if (!promotion) {
      throw new NotFoundException(
        'Promotion introuvable.',
      );
    }

    const access = await this.checkShopAccess(
      promotion.shopId,
      userId,
    );

    return {
      promotion,
      ...access,
    };
  }

  // =====================================================
  // CONVERTIR UNE DATE
  // =====================================================

  private parseDate(
    value: string,
    field: string,
  ): Date {
    if (
      typeof value !== 'string' ||
      !value.trim()
    ) {
      throw new BadRequestException(
        `${field} est obligatoire.`,
      );
    }

    // Exiger un fuseau horaire explicite.

    if (
      !/(Z|[+-]\d{2}:\d{2})$/i.test(value)
    ) {
      throw new BadRequestException(
        `${field} doit contenir un fuseau horaire.`,
      );
    }

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException(
        `${field} est invalide.`,
      );
    }

    return date;
  }

  // =====================================================
  // VALIDER LES DATES
  // =====================================================

  private validateDates(
    startsAt: Date,
    endsAt: Date,
    now: Date,
    requireFutureEnd = true,
  ) {
    if (
      Number.isNaN(startsAt.getTime()) ||
      Number.isNaN(endsAt.getTime())
    ) {
      throw new BadRequestException(
        'Les dates de la promotion sont invalides.',
      );
    }

    if (
      endsAt.getTime() <= startsAt.getTime()
    ) {
      throw new BadRequestException(
        'La date de fin doit être postérieure à la date de début.',
      );
    }

    if (
      requireFutureEnd &&
      endsAt.getTime() <= now.getTime()
    ) {
      throw new BadRequestException(
        'La date de fin doit être dans le futur.',
      );
    }
  }

  // =====================================================
  // VALIDER LES PRIX ET CALCULER LA RÉDUCTION
  // =====================================================

  private resolveDiscount(
    oldPrice: number | null | undefined,
    newPrice: number | null | undefined,
    discountPercent: number | null | undefined,
  ): number | null {
    const maxInt = 2147483647;

    if (
      oldPrice != null &&
      (
        !Number.isInteger(oldPrice) ||
        oldPrice <= 0 ||
        oldPrice > maxInt
      )
    ) {
      throw new BadRequestException(
        "L'ancien prix est invalide.",
      );
    }

    if (
      newPrice != null &&
      (
        !Number.isInteger(newPrice) ||
        newPrice < 0 ||
        newPrice > maxInt
      )
    ) {
      throw new BadRequestException(
        'Le nouveau prix est invalide.',
      );
    }

    if (
      discountPercent != null &&
      (
        !Number.isInteger(discountPercent) ||
        discountPercent < 1 ||
        discountPercent > 100
      )
    ) {
      throw new BadRequestException(
        'La réduction doit être comprise entre 1 et 100 %.',
      );
    }

    if (
      oldPrice != null &&
      newPrice == null
    ) {
      throw new BadRequestException(
        "Le nouveau prix est obligatoire lorsque l'ancien prix est renseigné.",
      );
    }

    // Calcul automatique lorsque les deux prix
    // sont renseignés.

    if (
      oldPrice != null &&
      newPrice != null
    ) {
      if (newPrice >= oldPrice) {
        throw new BadRequestException(
          "Le nouveau prix doit être inférieur à l'ancien prix.",
        );
      }

      if (newPrice === 0) {
        return 100;
      }

      // Arrondi inférieur pour ne pas annoncer
      // une réduction supérieure à la réalité.

      return Math.floor(
        ((oldPrice - newPrice) / oldPrice) * 100,
      );
    }

    return discountPercent ?? null;
  }

  // =====================================================
  // VALIDATION DE LA PAGINATION
  // =====================================================

  private validatePagination(
    page: number,
    limit: number,
  ) {
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      (page - 1) * limit > 2147483647
    ) {
      throw new BadRequestException(
        'Paramètres de pagination invalides.',
      );
    }
  }

  // =====================================================
  // CALCULER LE STATUT D'UNE PROMOTION
  // =====================================================

  private getPromotionStatus(
    promotion: {
      isActive: boolean;
      startsAt: Date;
      endsAt: Date;
    },
    now: Date,
  ): PromotionStatus {
    if (!promotion.isActive) {
      return 'DISABLED';
    }

    if (
      promotion.endsAt.getTime() <=
      now.getTime()
    ) {
      return 'EXPIRED';
    }

    if (
      promotion.startsAt.getTime() >
      now.getTime()
    ) {
      return 'SCHEDULED';
    }

    return 'ACTIVE';
  }

  // =====================================================
  // FORMATAGE DES PROMOTIONS
  // =====================================================

  private formatPromotion<
    T extends {
      isActive: boolean;
      startsAt: Date;
      endsAt: Date;
      oldPrice: number | null;
      newPrice: number | null;
      discountPercent: number | null;
    },
  >(
    promotion: T,
    now = new Date(),
  ) {
    const status = this.getPromotionStatus(
      promotion,
      now,
    );

    const remainingMilliseconds = Math.max(
      0,
      promotion.endsAt.getTime() -
        now.getTime(),
    );

    const remainingSeconds = Math.ceil(
      remainingMilliseconds / 1000,
    );

    const remainingDays = Math.ceil(
      remainingMilliseconds /
        (1000 * 60 * 60 * 24),
    );

    const savedAmount =
      promotion.oldPrice !== null &&
      promotion.newPrice !== null
        ? promotion.oldPrice -
          promotion.newPrice
        : null;

    const hasDiscount =
      (
        promotion.discountPercent !== null &&
        promotion.discountPercent > 0
      ) ||
      (
        savedAmount !== null &&
        savedAmount > 0
      );

    return {
      ...promotion,

      currency: 'XOF',

      status,

      isExpired: status === 'EXPIRED',

      isScheduled: status === 'SCHEDULED',

      isCurrentlyActive: status === 'ACTIVE',

      hasDiscount,

      savedAmount,

      remainingSeconds,

      remainingDays,

      endingSoon:
        status === 'ACTIVE' &&
        remainingMilliseconds <=
          3 * 24 * 60 * 60 * 1000,
    };
  }

  // =====================================================
  // CRÉER UNE PROMOTION
  // =====================================================

  async createPromotion(
    shopId: string,
    dto: CreateShopPromotionDto,
    userId: string,
  ) {
    await this.checkShopAccess(
      shopId,
      userId,
    );

    const title = dto.title?.trim();

    if (!title || title.length < 3) {
      throw new BadRequestException(
        'Le titre de la promotion est obligatoire.',
      );
    }

    const now = new Date();

    const startsAt =
      dto.startsAt != null
        ? this.parseDate(
            dto.startsAt,
            'La date de début',
          )
        : now;

    const endsAt = this.parseDate(
      dto.endsAt,
      'La date de fin',
    );

    this.validateDates(
      startsAt,
      endsAt,
      now,
    );

    const discountPercent =
      this.resolveDiscount(
        dto.oldPrice,
        dto.newPrice,
        dto.discountPercent,
      );

    const promotion =
      await this.prisma.shopPromotion.create({
        data: {
          shopId,

          title,

          description:
            dto.description?.trim(),

          imageUrl: dto.imageUrl,

          oldPrice: dto.oldPrice ?? null,

          newPrice: dto.newPrice ?? null,

          discountPercent,

          startsAt,

          endsAt,

          isActive: dto.isActive ?? true,
        },
      });

    return {
      message: 'Promotion ajoutée avec succès.',

      promotion: this.formatPromotion(
        promotion,
        now,
      ),
    };
  }

  // =====================================================
  // RECHERCHE PUBLIQUE DES PROMOTIONS
  // =====================================================

  async findAllPromotions(
    dto: SearchShopPromotionsDto,
  ) {
    const now = new Date();

    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;

    this.validatePagination(
      page,
      limit,
    );

    const skip = (page - 1) * limit;

    if (
      dto.minPrice != null &&
      dto.maxPrice != null &&
      dto.minPrice > dto.maxPrice
    ) {
      throw new BadRequestException(
        'Le prix minimum ne peut pas dépasser le prix maximum.',
      );
    }

    const filters:
      Prisma.ShopPromotionWhereInput[] = [
        this.publicPromotionWhere(now),
      ];

    const q = dto.q?.trim();

    // Recherche textuelle

    if (q) {
      filters.push({
        OR: [
          {
            title: {
              contains: q,
              mode: 'insensitive',
            },
          },
          {
            description: {
              contains: q,
              mode: 'insensitive',
            },
          },
          {
            shop: {
              name: {
                contains: q,
                mode: 'insensitive',
              },
            },
          },
          {
            shop: {
              category: {
                name: {
                  contains: q,
                  mode: 'insensitive',
                },
              },
            },
          },
        ],
      });
    }

    // Boutique

    if (dto.shopId) {
      filters.push({
        shopId: dto.shopId,
      });
    }

    // Catégorie

    if (dto.categoryId) {
      filters.push({
        shop: {
          categoryId: dto.categoryId,
        },
      });
    }

    // Ville

    if (dto.city?.trim()) {
      filters.push({
        shop: {
          city: {
            equals: dto.city.trim(),
            mode: 'insensitive',
          },
        },
      });
    }

    // Quartier

    if (dto.district?.trim()) {
      filters.push({
        shop: {
          district: {
            contains: dto.district.trim(),
            mode: 'insensitive',
          },
        },
      });
    }

    // Réduction minimale

    if (dto.minDiscount != null) {
      filters.push({
        discountPercent: {
          gte: dto.minDiscount,
        },
      });
    }

    // Filtrage par prix

    if (
      dto.minPrice != null ||
      dto.maxPrice != null
    ) {
      filters.push({
        newPrice: {
          gte: dto.minPrice ?? undefined,
          lte: dto.maxPrice ?? undefined,
        },
      });
    }

    const where:
      Prisma.ShopPromotionWhereInput = {
        AND: filters,
      };

    // =====================================================
    // TRI DES PROMOTIONS
    // =====================================================

    let orderBy:
      Prisma.ShopPromotionOrderByWithRelationInput[];

    switch (dto.sortBy) {
      case PromotionSortBy.ENDING_SOON:
        orderBy = [
          {
            endsAt: 'asc',
          },
          {
            id: 'asc',
          },
        ];
        break;

      case PromotionSortBy.DISCOUNT_DESC:
        orderBy = [
          {
            discountPercent: {
              sort: 'desc',
              nulls: 'last',
            },
          },
          {
            createdAt: 'desc',
          },
          {
            id: 'asc',
          },
        ];
        break;

      case PromotionSortBy.PRICE_ASC:
        orderBy = [
          {
            newPrice: {
              sort: 'asc',
              nulls: 'last',
            },
          },
          {
            id: 'asc',
          },
        ];
        break;

      case PromotionSortBy.PRICE_DESC:
        orderBy = [
          {
            newPrice: {
              sort: 'desc',
              nulls: 'last',
            },
          },
          {
            id: 'asc',
          },
        ];
        break;

      default:
        orderBy = [
          {
            createdAt: 'desc',
          },
          {
            id: 'asc',
          },
        ];
        break;
    }

    const [promotions, total] =
      await this.prisma.$transaction([
        this.prisma.shopPromotion.findMany({
          where,

          select: publicPromotionSelect,

          orderBy,

          skip,
          take: limit,
        }),

        this.prisma.shopPromotion.count({
          where,
        }),
      ]);

    return {
      promotions: promotions.map(
        (promotion) =>
          this.formatPromotion(
            promotion,
            now,
          ),
      ),

      meta: {
        total,
        page,
        limit,

        totalPages: Math.ceil(
          total / limit,
        ),

        hasNextPage:
          page * limit < total,

        hasPreviousPage:
          page > 1,
      },
    };
  }

  // =====================================================
  // PROMOTIONS PUBLIQUES D'UNE BOUTIQUE
  // =====================================================

  async findShopPromotions(
    shopId: string,
    dto: SearchShopPromotionsDto,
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
      },
    });

    if (!shop) {
      throw new NotFoundException(
        'Boutique introuvable ou indisponible.',
      );
    }

    return this.findAllPromotions({
      ...dto,
      shopId,
    });
  }

  // =====================================================
  // DÉTAIL PUBLIC D'UNE PROMOTION
  // =====================================================

  async findPromotionById(
    id: string,
  ) {
    const now = new Date();

    const promotion =
      await this.prisma.shopPromotion.findFirst({
        where: {
          id,

          ...this.publicPromotionWhere(now),
        },

        select: publicPromotionSelect,
      });

    if (!promotion) {
      throw new NotFoundException(
        'Promotion introuvable ou expirée.',
      );
    }

    return this.formatPromotion(
      promotion,
      now,
    );
  }

  // =====================================================
  // GÉRER LES PROMOTIONS D'UNE BOUTIQUE
  // =====================================================

  async findManagedPromotions(
    shopId: string,
    userId: string,
    page = 1,
    limit = 20,
  ) {
    await this.checkShopAccess(
      shopId,
      userId,
    );

    this.validatePagination(
      page,
      limit,
    );

    const now = new Date();

    const skip = (page - 1) * limit;

    const where:
      Prisma.ShopPromotionWhereInput = {
        shopId,
      };

    const [promotions, total] =
      await this.prisma.$transaction([
        this.prisma.shopPromotion.findMany({
          where,

          orderBy: [
            {
              createdAt: 'desc',
            },
            {
              id: 'asc',
            },
          ],

          skip,
          take: limit,
        }),

        this.prisma.shopPromotion.count({
          where,
        }),
      ]);

    return {
      promotions: promotions.map(
        (promotion) =>
          this.formatPromotion(
            promotion,
            now,
          ),
      ),

      meta: {
        total,
        page,
        limit,

        totalPages: Math.ceil(
          total / limit,
        ),

        hasNextPage:
          page * limit < total,

        hasPreviousPage:
          page > 1,
      },
    };
  }

  // =====================================================
  // MODIFIER UNE PROMOTION
  // =====================================================

  async updatePromotion(
    id: string,
    dto: UpdateShopPromotionDto,
    userId: string,
  ) {
    const { promotion } =
      await this.checkPromotionAccess(
        id,
        userId,
      );

    const now = new Date();

    const title =
      dto.title !== undefined
        ? dto.title?.trim()
        : promotion.title;

    if (!title || title.length < 3) {
      throw new BadRequestException(
        'Le titre de la promotion est obligatoire.',
      );
    }

    const startsAt =
      dto.startsAt !== undefined
        ? this.parseDate(
            dto.startsAt,
            'La date de début',
          )
        : promotion.startsAt;

    const endsAt =
      dto.endsAt !== undefined
        ? this.parseDate(
            dto.endsAt,
            'La date de fin',
          )
        : promotion.endsAt;

    const datesChanged =
      dto.startsAt !== undefined ||
      dto.endsAt !== undefined;

    this.validateDates(
      startsAt,
      endsAt,
      now,
      datesChanged || dto.isActive === true,
    );

    const oldPrice =
      dto.oldPrice !== undefined
        ? dto.oldPrice
        : promotion.oldPrice;

    const newPrice =
      dto.newPrice !== undefined
        ? dto.newPrice
        : promotion.newPrice;

    // Ne pas conserver automatiquement une ancienne
    // réduction calculée si les prix sont supprimés.

    const previousDiscountWasCalculated =
      promotion.oldPrice !== null &&
      promotion.newPrice !== null;

    const pricesChanged =
      dto.oldPrice !== undefined ||
      dto.newPrice !== undefined;

    const requestedDiscount =
      dto.discountPercent !== undefined
        ? dto.discountPercent
        : pricesChanged &&
          previousDiscountWasCalculated
          ? null
          : promotion.discountPercent;

    const discountPercent =
      this.resolveDiscount(
        oldPrice,
        newPrice,
        // Une réduction calculée peut être égale
        // à zéro si la baisse est inférieure à 1 %.
        requestedDiscount === 0
          ? null
          : requestedDiscount,
      );

    const updated =
      await this.prisma.shopPromotion.update({
        where: {
          id,
        },

        data: {
          title,

          description:
            dto.description === undefined
              ? undefined
              : dto.description?.trim() ?? null,

          imageUrl:
            dto.imageUrl === undefined
              ? undefined
              : dto.imageUrl ?? null,

          oldPrice,

          newPrice,

          discountPercent,

          startsAt,

          endsAt,

          isActive:
            dto.isActive ??
            promotion.isActive,
        },
      });

    return {
      message: 'Promotion modifiée avec succès.',

      promotion: this.formatPromotion(
        updated,
        now,
      ),
    };
  }

  // =====================================================
  // ACTIVER / DÉSACTIVER UNE PROMOTION
  // =====================================================

  async togglePromotionStatus(
    id: string,
    userId: string,
  ) {
    const { promotion } =
      await this.checkPromotionAccess(
        id,
        userId,
      );

    const now = new Date();

    const nextStatus =
      !promotion.isActive;

    if (
      nextStatus &&
      promotion.endsAt.getTime() <=
        now.getTime()
    ) {
      throw new BadRequestException(
        'Cette promotion est expirée. Veuillez modifier sa date de fin avant de la réactiver.',
      );
    }

    const updated =
      await this.prisma.shopPromotion.update({
        where: {
          id,
        },

        data: {
          isActive: nextStatus,
        },
      });

    return {
      message: updated.isActive
        ? 'Promotion activée avec succès.'
        : 'Promotion désactivée avec succès.',

      promotion: this.formatPromotion(
        updated,
        now,
      ),
    };
  }

  // =====================================================
  // SUPPRIMER UNE PROMOTION
  // =====================================================

  async deletePromotion(
    id: string,
    userId: string,
  ) {
    await this.checkPromotionAccess(
      id,
      userId,
    );

    await this.prisma.shopPromotion.delete({
      where: {
        id,
      },
    });

    return {
      message: 'Promotion supprimée avec succès.',
    };
  }
}
