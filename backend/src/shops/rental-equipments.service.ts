
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import {
  Prisma,
  UserRole,
  ProductCondition,
  RentalPriceUnit,
  ShopVerificationStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

import {
  CreateRentalEquipmentDto,
} from './dto/create-rental-equipment.dto';

import {
  UpdateRentalEquipmentDto,
} from './dto/update-rental-equipment.dto';

import {
  SearchRentalEquipmentsDto,
  RentalSortBy,
} from './dto/search-rental-equipments.dto';

// =====================================================
// INFORMATIONS PUBLIQUES DES ÉQUIPEMENTS
// =====================================================

const publicRentalSelect = {
  id: true,
  name: true,
  description: true,

  category: true,
  brand: true,
  model: true,
  condition: true,

  price: true,
  priceUnit: true,
  currency: true,

  depositAmount: true,
  minimumDuration: true,

  withOperator: true,
  deliveryAvailable: true,

  quantity: true,
  isAvailable: true,

  imageUrl: true,
  images: true,

  createdAt: true,
  updatedAt: true,

  shop: {
    select: {
      id: true,
      name: true,
      slug: true,
      logoUrl: true,

      phone: true,
      whatsapp: true,
      email: true,

      country: true,
      city: true,
      district: true,
      address: true,

      latitude: true,
      longitude: true,

      offersRental: true,
      offersDelivery: true,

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
} satisfies Prisma.RentalEquipmentSelect;

// =====================================================
// CONDITIONS DE VISIBILITÉ PUBLIQUE
// =====================================================

const publicRentalWhere: Prisma.RentalEquipmentWhereInput = {
  isActive: true,

  shop: {
    isActive: true,

    offersRental: true,

    verificationStatus:
      ShopVerificationStatus.APPROVED,

    category: {
      isActive: true,
    },
  },
};

@Injectable()
export class RentalEquipmentsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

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
        offersRental: true,
        verificationStatus: true,
      },
    });

    if (!shop) {
      throw new NotFoundException(
        'Boutique introuvable.',
      );
    }

    const isAdmin = user.role === UserRole.ADMIN;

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
  // VÉRIFIER LES DROITS SUR UN ÉQUIPEMENT
  // =====================================================

  private async checkEquipmentAccess(
    id: string,
    userId: string,
  ) {
    const equipment =
      await this.prisma.rentalEquipment.findUnique({
        where: {
          id,
        },
      });

    if (!equipment) {
      throw new NotFoundException(
        'Équipement introuvable.',
      );
    }

    const access = await this.checkShopAccess(
      equipment.shopId,
      userId,
    );

    return {
      equipment,
      ...access,
    };
  }

  // =====================================================
  // VALIDATION DES VALEURS NUMÉRIQUES
  // =====================================================

  private validateValues(
    price: number | null | undefined,
    depositAmount: number | null | undefined,
    minimumDuration: number,
    quantity: number,
  ) {
    const maxInt = 2147483647;

    if (
      price != null &&
      (
        !Number.isInteger(price) ||
        price < 0 ||
        price > maxInt
      )
    ) {
      throw new BadRequestException(
        'Le prix de location est invalide.',
      );
    }

    if (
      depositAmount != null &&
      (
        !Number.isInteger(depositAmount) ||
        depositAmount < 0 ||
        depositAmount > maxInt
      )
    ) {
      throw new BadRequestException(
        'Le montant de la caution est invalide.',
      );
    }

    if (
      !Number.isInteger(minimumDuration) ||
      minimumDuration < 1 ||
      minimumDuration > maxInt
    ) {
      throw new BadRequestException(
        'La durée minimale doit être supérieure ou égale à 1.',
      );
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 0 ||
      quantity > maxInt
    ) {
      throw new BadRequestException(
        'La quantité est invalide.',
      );
    }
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
  // LIBELLÉ DE L'UNITÉ DE LOCATION
  // =====================================================

  private getPriceUnitLabel(
    priceUnit: RentalPriceUnit,
  ): string {
    switch (priceUnit) {
      case RentalPriceUnit.HOUR:
        return 'heure';

      case RentalPriceUnit.DAY:
        return 'jour';

      case RentalPriceUnit.WEEK:
        return 'semaine';

      case RentalPriceUnit.MONTH:
        return 'mois';

      default:
        return 'jour';
    }
  }

  // =====================================================
  // FORMATAGE DES ÉQUIPEMENTS
  // =====================================================

  private formatEquipment<
    T extends {
      price: number | null;
      priceUnit: RentalPriceUnit;
      depositAmount: number | null;
      minimumDuration: number;
      quantity: number;
      isAvailable: boolean;
    },
  >(equipment: T) {
    const minimumRentalCost =
      equipment.price !== null
        ? equipment.price *
          equipment.minimumDuration
        : null;

    const minimumTotalCost =
      minimumRentalCost !== null &&
      equipment.depositAmount !== null
        ? minimumRentalCost +
          equipment.depositAmount
        : null;

    return {
      ...equipment,

      priceUnitLabel: this.getPriceUnitLabel(
        equipment.priceUnit,
      ),

      priceOnRequest:
        equipment.price === null,

      depositRequired:
        equipment.depositAmount !== null
          ? equipment.depositAmount > 0
          : null,

      depositOnRequest:
        equipment.depositAmount === null,

      minimumRentalCost,
      minimumTotalCost,

      isAvailable:
        equipment.isAvailable &&
        equipment.quantity > 0,
    };
  }

  // =====================================================
  // CRÉER UN ÉQUIPEMENT
  // =====================================================

  async createEquipment(
    shopId: string,
    dto: CreateRentalEquipmentDto,
    userId: string,
  ) {
    const { shop } = await this.checkShopAccess(
      shopId,
      userId,
    );

    if (!shop.offersRental) {
      throw new BadRequestException(
        'Cette boutique ne propose pas de location de matériel.',
      );
    }

    const name = dto.name?.trim();

    if (!name || name.length < 2) {
      throw new BadRequestException(
        "Le nom de l'équipement est obligatoire.",
      );
    }

    const quantity = dto.quantity ?? 1;

    const minimumDuration =
      dto.minimumDuration ?? 1;

    this.validateValues(
      dto.price,
      dto.depositAmount,
      minimumDuration,
      quantity,
    );

    const isAvailable =
      quantity > 0 &&
      (dto.isAvailable ?? true);

    const equipment =
      await this.prisma.rentalEquipment.create({
        data: {
          shopId,

          name,

          description: dto.description?.trim(),

          category: dto.category?.trim(),
          brand: dto.brand?.trim(),
          model: dto.model?.trim(),

          condition:
            dto.condition ??
            ProductCondition.USED,

          price: dto.price,

          priceUnit:
            dto.priceUnit ??
            RentalPriceUnit.DAY,

          currency: 'XOF',

          depositAmount: dto.depositAmount,

          minimumDuration,

          withOperator:
            dto.withOperator ?? false,

          deliveryAvailable:
            dto.deliveryAvailable ?? false,

          quantity,

          isAvailable,

          imageUrl: dto.imageUrl,

          images: dto.images ?? [],

          isActive: dto.isActive ?? true,
        },

        select: publicRentalSelect,
      });

    return {
      message: 'Équipement ajouté avec succès.',

      equipment:
        this.formatEquipment(equipment),
    };
  }

  // =====================================================
  // RECHERCHE PUBLIQUE DES ÉQUIPEMENTS
  // =====================================================

  async findAllEquipments(
    dto: SearchRentalEquipmentsDto,
  ) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;

    this.validatePagination(page, limit);

    const skip = (page - 1) * limit;

    const q = dto.q?.trim();

    // Vérifier les prix

    if (
      dto.minPrice != null &&
      dto.maxPrice != null &&
      dto.minPrice > dto.maxPrice
    ) {
      throw new BadRequestException(
        'Le prix minimum ne peut pas dépasser le prix maximum.',
      );
    }

    // Ne pas comparer des tarifs horaires
    // avec des tarifs journaliers ou mensuels.

    const usesPriceFilter =
      dto.minPrice != null ||
      dto.maxPrice != null ||
      dto.sortBy === RentalSortBy.PRICE_ASC ||
      dto.sortBy === RentalSortBy.PRICE_DESC;

    if (usesPriceFilter && !dto.priceUnit) {
      throw new BadRequestException(
        'Veuillez préciser une unité de location pour comparer les prix.',
      );
    }

    const filters:
      Prisma.RentalEquipmentWhereInput[] = [
        publicRentalWhere,
      ];

    // Recherche textuelle

    if (q) {
      filters.push({
        OR: [
          {
            name: {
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
            category: {
              contains: q,
              mode: 'insensitive',
            },
          },
          {
            brand: {
              contains: q,
              mode: 'insensitive',
            },
          },
          {
            model: {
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
        ],
      });
    }

    // Boutique

    if (dto.shopId) {
      filters.push({
        shopId: dto.shopId,
      });
    }

    // Catégorie de boutique

    if (dto.categoryId) {
      filters.push({
        shop: {
          categoryId: dto.categoryId,
        },
      });
    }

    // Catégorie du matériel

    if (dto.category?.trim()) {
      filters.push({
        category: {
          contains: dto.category.trim(),
          mode: 'insensitive',
        },
      });
    }

    // Marque

    if (dto.brand?.trim()) {
      filters.push({
        brand: {
          contains: dto.brand.trim(),
          mode: 'insensitive',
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

    // État du matériel

    if (dto.condition) {
      filters.push({
        condition: dto.condition,
      });
    }

    // Unité de tarification

    if (dto.priceUnit) {
      filters.push({
        priceUnit: dto.priceUnit,
      });
    }

    // Prix

    if (
      dto.minPrice != null ||
      dto.maxPrice != null
    ) {
      filters.push({
        price: {
          gte: dto.minPrice ?? undefined,
          lte: dto.maxPrice ?? undefined,
        },
      });
    }

    // Caution maximale

    if (dto.maxDeposit != null) {
      filters.push({
        depositAmount: {
          lte: dto.maxDeposit,
        },
      });
    }

    // Disponibilité

    if (dto.isAvailable === true) {
      filters.push({
        isAvailable: true,

        quantity: {
          gt: 0,
        },
      });
    }

    if (dto.isAvailable === false) {
      filters.push({
        OR: [
          {
            isAvailable: false,
          },
          {
            quantity: {
              lte: 0,
            },
          },
        ],
      });
    }

    // Avec opérateur

    if (typeof dto.withOperator === 'boolean') {
      filters.push({
        withOperator: dto.withOperator,
      });
    }

    // Livraison

    if (
      typeof dto.deliveryAvailable === 'boolean'
    ) {
      filters.push({
        deliveryAvailable:
          dto.deliveryAvailable,
      });
    }

    const where:
      Prisma.RentalEquipmentWhereInput = {
        AND: filters,
      };

    // =====================================================
    // TRI DES ÉQUIPEMENTS
    // =====================================================

    let orderBy:
      Prisma.RentalEquipmentOrderByWithRelationInput[];

    switch (dto.sortBy) {
      case RentalSortBy.PRICE_ASC:
        orderBy = [
          {
            price: {
              sort: 'asc',
              nulls: 'last',
            },
          },
          {
            id: 'asc',
          },
        ];
        break;

      case RentalSortBy.PRICE_DESC:
        orderBy = [
          {
            price: {
              sort: 'desc',
              nulls: 'last',
            },
          },
          {
            id: 'asc',
          },
        ];
        break;

      case RentalSortBy.NAME_ASC:
        orderBy = [
          {
            name: 'asc',
          },
          {
            id: 'asc',
          },
        ];
        break;

      default:
        orderBy = [
          {
            isAvailable: 'desc',
          },
          {
            createdAt: 'desc',
          },
          {
            id: 'asc',
          },
        ];
        break;
    }

    const [equipments, total] =
      await this.prisma.$transaction([
        this.prisma.rentalEquipment.findMany({
          where,

          select: publicRentalSelect,

          orderBy,

          skip,
          take: limit,
        }),

        this.prisma.rentalEquipment.count({
          where,
        }),
      ]);

    return {
      equipments: equipments.map((equipment) =>
        this.formatEquipment(equipment),
      ),

      meta: {
        total,
        page,
        limit,

        totalPages: Math.ceil(total / limit),

        hasNextPage: page * limit < total,

        hasPreviousPage: page > 1,
      },
    };
  }

  // =====================================================
  // ÉQUIPEMENTS PUBLICS D'UNE BOUTIQUE
  // =====================================================

  async findShopEquipments(
    shopId: string,
    dto: SearchRentalEquipmentsDto,
  ) {
    const shop = await this.prisma.shop.findFirst({
      where: {
        id: shopId,

        isActive: true,
        offersRental: true,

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
        'Boutique introuvable ou indisponible pour la location.',
      );
    }

    return this.findAllEquipments({
      ...dto,
      shopId,
    });
  }

  // =====================================================
  // DÉTAIL PUBLIC D'UN ÉQUIPEMENT
  // =====================================================

  async findEquipmentById(id: string) {
    const equipment =
      await this.prisma.rentalEquipment.findFirst({
        where: {
          id,
          ...publicRentalWhere,
        },

        select: publicRentalSelect,
      });

    if (!equipment) {
      throw new NotFoundException(
        'Équipement introuvable ou indisponible.',
      );
    }

    return this.formatEquipment(equipment);
  }

  // =====================================================
  // GESTION DES ÉQUIPEMENTS D'UNE BOUTIQUE
  // =====================================================

  async findManagedEquipments(
    shopId: string,
    userId: string,
    page = 1,
    limit = 20,
  ) {
    await this.checkShopAccess(
      shopId,
      userId,
    );

    this.validatePagination(page, limit);

    const skip = (page - 1) * limit;

    const where:
      Prisma.RentalEquipmentWhereInput = {
        shopId,
      };

    const [equipments, total] =
      await this.prisma.$transaction([
        this.prisma.rentalEquipment.findMany({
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

        this.prisma.rentalEquipment.count({
          where,
        }),
      ]);

    return {
      equipments: equipments.map((equipment) =>
        this.formatEquipment(equipment),
      ),

      meta: {
        total,
        page,
        limit,

        totalPages: Math.ceil(total / limit),

        hasNextPage: page * limit < total,

        hasPreviousPage: page > 1,
      },
    };
  }

  // =====================================================
  // MODIFIER UN ÉQUIPEMENT
  // =====================================================

  async updateEquipment(
    id: string,
    dto: UpdateRentalEquipmentDto,
    userId: string,
  ) {
    const { equipment, shop } =
      await this.checkEquipmentAccess(
        id,
        userId,
      );

    const name =
      dto.name !== undefined
        ? dto.name?.trim()
        : equipment.name;

    if (!name || name.length < 2) {
      throw new BadRequestException(
        "Le nom de l'équipement est obligatoire.",
      );
    }

    const price =
      dto.price !== undefined
        ? dto.price
        : equipment.price;

    const depositAmount =
      dto.depositAmount !== undefined
        ? dto.depositAmount
        : equipment.depositAmount;

    const minimumDuration =
      dto.minimumDuration ??
      equipment.minimumDuration;

    const quantity =
      dto.quantity ??
      equipment.quantity;

    this.validateValues(
      price,
      depositAmount,
      minimumDuration,
      quantity,
    );

    let isAvailable =
      dto.isAvailable ??
      equipment.isAvailable;

    // Quantité épuisée

    if (quantity === 0) {
      isAvailable = false;
    }

    // Remise en disponibilité automatique

    if (
      dto.isAvailable === undefined &&
      equipment.quantity === 0 &&
      quantity > 0
    ) {
      isAvailable = true;
    }

    const isActive =
      dto.isActive ??
      equipment.isActive;

    // Interdire la réactivation si la boutique
    // ne propose plus de location.

    if (
      !shop.offersRental &&
      dto.isActive === true
    ) {
      throw new BadRequestException(
        'La location est désactivée pour cette boutique.',
      );
    }

    const updated =
      await this.prisma.rentalEquipment.update({
        where: {
          id,
        },

        data: {
          name,

          description:
            dto.description === undefined
              ? undefined
              : dto.description?.trim() ?? null,

          category:
            dto.category === undefined
              ? undefined
              : dto.category?.trim() ?? null,

          brand:
            dto.brand === undefined
              ? undefined
              : dto.brand?.trim() ?? null,

          model:
            dto.model === undefined
              ? undefined
              : dto.model?.trim() ?? null,

          condition:
            dto.condition ?? undefined,

          price,

          priceUnit:
            dto.priceUnit ?? undefined,

          depositAmount,

          minimumDuration,

          withOperator:
            dto.withOperator ?? undefined,

          deliveryAvailable:
            dto.deliveryAvailable ?? undefined,

          quantity,

          isAvailable,

          imageUrl: dto.imageUrl,

          images: dto.images ?? undefined,

          isActive,
        },
      });

    return {
      message: 'Équipement modifié avec succès.',

      equipment:
        this.formatEquipment(updated),
    };
  }

  // =====================================================
  // ACTIVER / DÉSACTIVER UN ÉQUIPEMENT
  // =====================================================

  async toggleEquipmentStatus(
    id: string,
    userId: string,
  ) {
    const { equipment, shop } =
      await this.checkEquipmentAccess(
        id,
        userId,
      );

    const nextStatus = !equipment.isActive;

    if (
      nextStatus &&
      !shop.offersRental
    ) {
      throw new BadRequestException(
        'La location est désactivée pour cette boutique.',
      );
    }

    const updated =
      await this.prisma.rentalEquipment.update({
        where: {
          id,
        },

        data: {
          isActive: nextStatus,
        },
      });

    return {
      message: updated.isActive
        ? 'Équipement activé avec succès.'
        : 'Équipement désactivé avec succès.',

      equipment:
        this.formatEquipment(updated),
    };
  }

  // =====================================================
  // SUPPRIMER UN ÉQUIPEMENT
  // =====================================================

  async deleteEquipment(
    id: string,
    userId: string,
  ) {
    await this.checkEquipmentAccess(
      id,
      userId,
    );

    await this.prisma.rentalEquipment.delete({
      where: {
        id,
      },
    });

    return {
      message: 'Équipement supprimé avec succès.',
    };
  }
}
