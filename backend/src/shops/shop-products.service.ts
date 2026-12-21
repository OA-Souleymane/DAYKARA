
import {
  Injectable,
  NotFoundException,
  ForbiddenException,
  BadRequestException,
} from '@nestjs/common';

import {
  Prisma,
  UserRole,
  ProductAvailability,
  ShopVerificationStatus,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

import { CreateShopProductDto } from './dto/create-shop-product.dto';
import { UpdateShopProductDto } from './dto/update-shop-product.dto';

import {
  SearchShopProductsDto,
  ProductSortBy,
} from './dto/search-shop-products.dto';

// =====================================================
// INFORMATIONS PUBLIQUES DES PRODUITS
// =====================================================

const publicProductSelect = {
  id: true,
  name: true,
  description: true,
  category: true,
  brand: true,
  model: true,
  reference: true,

  condition: true,

  price: true,
  oldPrice: true,
  currency: true,

  availability: true,
  stockQuantity: true,
  warranty: true,

  imageUrl: true,
  images: true,

  isFeatured: true,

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
} satisfies Prisma.ShopProductSelect;

// =====================================================
// CONDITIONS DE VISIBILITÉ PUBLIQUE
// =====================================================

const publicProductWhere: Prisma.ShopProductWhereInput = {
  isActive: true,

  shop: {
    isActive: true,
    verificationStatus: ShopVerificationStatus.APPROVED,

    category: {
      isActive: true,
    },
  },
};

@Injectable()
export class ShopProductsService {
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
        offersSales: true,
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
  // VÉRIFIER LES DROITS SUR UN PRODUIT
  // =====================================================

  private async checkProductAccess(
    productId: string,
    userId: string,
  ) {
    const product =
      await this.prisma.shopProduct.findUnique({
        where: {
          id: productId,
        },
      });

    if (!product) {
      throw new NotFoundException(
        'Produit introuvable.',
      );
    }

    const access = await this.checkShopAccess(
      product.shopId,
      userId,
    );

    return {
      product,
      ...access,
    };
  }

  // =====================================================
  // VÉRIFIER LES PRIX
  // =====================================================

  private validatePrices(
    price?: number | null,
    oldPrice?: number | null,
  ) {
    if (price != null && price < 0) {
      throw new BadRequestException(
        'Le prix ne peut pas être négatif.',
      );
    }

    if (oldPrice != null && oldPrice < 0) {
      throw new BadRequestException(
        "L'ancien prix ne peut pas être négatif.",
      );
    }

    if (oldPrice != null && price == null) {
      throw new BadRequestException(
        "Le prix actuel est obligatoire lorsqu'un ancien prix est renseigné.",
      );
    }

    if (
      price != null &&
      oldPrice != null &&
      oldPrice <= price
    ) {
      throw new BadRequestException(
        "L'ancien prix doit être supérieur au prix actuel.",
      );
    }
  }

  // =====================================================
  // DÉTERMINER LA DISPONIBILITÉ
  // =====================================================

  private resolveAvailability(
    availability: ProductAvailability,
    stockQuantity?: number | null,
  ): ProductAvailability {
    if (
      stockQuantity != null &&
      stockQuantity < 0
    ) {
      throw new BadRequestException(
        'La quantité ne peut pas être négative.',
      );
    }

    if (
      availability === ProductAvailability.ON_ORDER
    ) {
      return ProductAvailability.ON_ORDER;
    }

    if (stockQuantity === 0) {
      return ProductAvailability.OUT_OF_STOCK;
    }

    return availability;
  }

  // =====================================================
  // CALCULER LA RÉDUCTION
  // =====================================================

  private calculateDiscount(
    price?: number | null,
    oldPrice?: number | null,
  ): number {
    if (
      price == null ||
      oldPrice == null ||
      oldPrice <= 0 ||
      oldPrice <= price
    ) {
      return 0;
    }

    return Math.round(
      ((oldPrice - price) / oldPrice) * 100,
    );
  }

  // =====================================================
  // FORMATER UN PRODUIT
  // =====================================================

  private formatProduct<
    T extends {
      price: number | null;
      oldPrice: number | null;
    },
  >(product: T) {
    const discountPercent = this.calculateDiscount(
      product.price,
      product.oldPrice,
    );

    return {
      ...product,

      isOnPromotion:
        product.price != null &&
        product.oldPrice != null &&
        product.oldPrice > product.price,

      discountPercent,

      priceOnRequest: product.price == null,
    };
  }

  // =====================================================
  // CRÉER UN PRODUIT
  // =====================================================

  async createProduct(
    shopId: string,
    dto: CreateShopProductDto,
    userId: string,
  ) {
    const { shop } = await this.checkShopAccess(
      shopId,
      userId,
    );

    if (!shop.offersSales) {
      throw new BadRequestException(
        "Cette boutique ne propose pas d'articles en vente.",
      );
    }

    const name = dto.name.trim();

    if (name.length < 2) {
      throw new BadRequestException(
        'Le nom du produit est obligatoire.',
      );
    }

    this.validatePrices(
      dto.price,
      dto.oldPrice,
    );

    const availability =
      this.resolveAvailability(
        dto.availability ??
          ProductAvailability.IN_STOCK,

        dto.stockQuantity,
      );

    const product =
      await this.prisma.shopProduct.create({
        data: {
          shopId,

          name,
          description: dto.description?.trim(),

          category: dto.category?.trim(),
          brand: dto.brand?.trim(),
          model: dto.model?.trim(),
          reference: dto.reference?.trim(),

          condition: dto.condition ?? 'NEW',

          price: dto.price,
          oldPrice: dto.oldPrice,

          currency: 'XOF',

          availability,

          stockQuantity: dto.stockQuantity,
          warranty: dto.warranty?.trim(),

          imageUrl: dto.imageUrl,
          images: dto.images ?? [],

          isActive: dto.isActive ?? true,

          isFeatured: false,
        },

        select: publicProductSelect,
      });

    return {
      message: 'Produit ajouté avec succès.',

      product: this.formatProduct(product),
    };
  }

  // =====================================================
  // RECHERCHE PUBLIQUE DES PRODUITS
  // =====================================================

  async findAllProducts(
    dto: SearchShopProductsDto,
  ) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;

    const skip = (page - 1) * limit;

    const q = dto.q?.trim();

    if (
      dto.minPrice != null &&
      dto.maxPrice != null &&
      dto.minPrice > dto.maxPrice
    ) {
      throw new BadRequestException(
        'Le prix minimum doit être inférieur ou égal au prix maximum.',
      );
    }

    const filters: Prisma.ShopProductWhereInput[] =
      [publicProductWhere];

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
            reference: {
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

    // Filtre par boutique

    if (dto.shopId) {
      filters.push({
        shopId: dto.shopId,
      });
    }

    // Filtre par catégorie de boutique

    if (dto.categoryId) {
      filters.push({
        shop: {
          categoryId: dto.categoryId,
        },
      });
    }

    // Catégorie du produit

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

    // État du produit

    if (dto.condition) {
      filters.push({
        condition: dto.condition,
      });
    }

    // Disponibilité

    if (dto.availability) {
      filters.push({
        availability: dto.availability,
      });
    }

    // Prix minimum et maximum

    if (
      dto.minPrice != null ||
      dto.maxPrice != null
    ) {
      filters.push({
        price: {
          gte: dto.minPrice,
          lte: dto.maxPrice,
        },
      });
    }

    // Produits en promotion

    if (dto.promotionsOnly === true) {
      filters.push({
        price: {
          not: null,
        },

        oldPrice: {
          gt: this.prisma.shopProduct.fields.price,
        },
      });
    }

    // Conditions finales

    const where: Prisma.ShopProductWhereInput = {
      AND: filters,
    };

    // Tri des produits

    let orderBy:
      Prisma.ShopProductOrderByWithRelationInput[];

    switch (dto.sortBy) {
      case ProductSortBy.PRICE_ASC:
        orderBy = [
          {
            price: {
              sort: 'asc',
              nulls: 'last',
            },
          },
          { id: 'asc' },
        ];
        break;

      case ProductSortBy.PRICE_DESC:
        orderBy = [
          {
            price: {
              sort: 'desc',
              nulls: 'last',
            },
          },
          { id: 'asc' },
        ];
        break;

      case ProductSortBy.NAME_ASC:
        orderBy = [
          { name: 'asc' },
          { id: 'asc' },
        ];
        break;

      default:
        orderBy = [
          { isFeatured: 'desc' },
          { createdAt: 'desc' },
          { id: 'asc' },
        ];
        break;
    }

    const [products, total] =
      await this.prisma.$transaction([
        this.prisma.shopProduct.findMany({
          where,
          select: publicProductSelect,
          orderBy,
          skip,
          take: limit,
        }),

        this.prisma.shopProduct.count({
          where,
        }),
      ]);

    return {
      products: products.map((product) =>
        this.formatProduct(product),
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
  // PRODUITS PUBLICS D'UNE BOUTIQUE
  // =====================================================

  async findShopProducts(
    shopId: string,
    dto: SearchShopProductsDto,
  ) {
    const shop = await this.prisma.shop.findFirst({
      where: {
        id: shopId,
        isActive: true,
        verificationStatus: 'APPROVED',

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

    return this.findAllProducts({
      ...dto,
      shopId,
    });
  }

  // =====================================================
  // DÉTAIL PUBLIC D'UN PRODUIT
  // =====================================================

  async findProductById(id: string) {
    const product =
      await this.prisma.shopProduct.findFirst({
        where: {
          id,
          ...publicProductWhere,
        },

        select: publicProductSelect,
      });

    if (!product) {
      throw new NotFoundException(
        'Produit introuvable ou indisponible.',
      );
    }

    return this.formatProduct(product);
  }

  // =====================================================
  // GESTION DES PRODUITS D'UNE BOUTIQUE
  // =====================================================

  async findManagedProducts(
    shopId: string,
    userId: string,
    page = 1,
    limit = 20,
  ) {
    await this.checkShopAccess(
      shopId,
      userId,
    );

    const skip = (page - 1) * limit;

    const where: Prisma.ShopProductWhereInput = {
      shopId,
    };

    const [products, total] =
      await this.prisma.$transaction([
        this.prisma.shopProduct.findMany({
          where,

          orderBy: [
            { createdAt: 'desc' },
            { id: 'asc' },
          ],

          skip,
          take: limit,
        }),

        this.prisma.shopProduct.count({
          where,
        }),
      ]);

    return {
      products: products.map((product) =>
        this.formatProduct(product),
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
  // MODIFIER UN PRODUIT
  // =====================================================

  async updateProduct(
    id: string,
    dto: UpdateShopProductDto,
    userId: string,
  ) {
    const { product } =
      await this.checkProductAccess(
        id,
        userId,
      );

    const name =
      dto.name !== undefined
        ? dto.name?.trim()
        : product.name;

    if (!name || name.length < 2) {
      throw new BadRequestException(
        'Le nom du produit est obligatoire.',
      );
    }

    const price =
      dto.price !== undefined
        ? dto.price
        : product.price;

    const oldPrice =
      dto.oldPrice !== undefined
        ? dto.oldPrice
        : product.oldPrice;

    this.validatePrices(price, oldPrice);

    const stockQuantity =
      dto.stockQuantity !== undefined
        ? dto.stockQuantity
        : product.stockQuantity;

    let requestedAvailability =
      dto.availability ??
      product.availability;

    // Remise en stock automatique

    if (
      dto.availability === undefined &&
      dto.stockQuantity != null &&
      dto.stockQuantity > 0 &&
      product.stockQuantity === 0 &&
      product.availability ===
        ProductAvailability.OUT_OF_STOCK
    ) {
      requestedAvailability =
        ProductAvailability.IN_STOCK;
    }

    const availability =
      this.resolveAvailability(
        requestedAvailability,
        stockQuantity,
      );

    const updated =
      await this.prisma.shopProduct.update({
        where: {
          id,
        },

        data: {
          name,

          description: dto.description?.trim(),

          category: dto.category?.trim(),
          brand: dto.brand?.trim(),
          model: dto.model?.trim(),
          reference: dto.reference?.trim(),

          condition: dto.condition ?? undefined,

          price,
          oldPrice,

          availability,
          stockQuantity,

          warranty: dto.warranty?.trim(),

          imageUrl: dto.imageUrl,
          images: dto.images ?? undefined,

          isActive: dto.isActive ?? undefined,
        },
      });

    return {
      message: 'Produit modifié avec succès.',

      product: this.formatProduct(updated),
    };
  }

  // =====================================================
  // ACTIVER / DÉSACTIVER UN PRODUIT
  // =====================================================

  async toggleProductStatus(
    id: string,
    userId: string,
  ) {
    const { product } =
      await this.checkProductAccess(
        id,
        userId,
      );

    const updated =
      await this.prisma.shopProduct.update({
        where: {
          id,
        },

        data: {
          isActive: !product.isActive,
        },
      });

    return {
      message: updated.isActive
        ? 'Produit activé avec succès.'
        : 'Produit désactivé avec succès.',

      product: this.formatProduct(updated),
    };
  }

  // =====================================================
  // METTRE UN PRODUIT EN AVANT - ADMIN
  // =====================================================

  async setProductFeatured(
    id: string,
    userId: string,
    isFeatured: boolean,
  ) {
    const { isAdmin } =
      await this.checkProductAccess(
        id,
        userId,
      );

    if (!isAdmin) {
      throw new ForbiddenException(
        'Cette opération est réservée aux administrateurs.',
      );
    }

    const updated =
      await this.prisma.shopProduct.update({
        where: {
          id,
        },

        data: {
          isFeatured,
        },
      });

    return {
      message: isFeatured
        ? 'Produit mis en avant.'
        : 'Mise en avant retirée.',

      product: this.formatProduct(updated),
    };
  }

  // =====================================================
  // SUPPRIMER UN PRODUIT
  // =====================================================

  async deleteProduct(
    id: string,
    userId: string,
  ) {
    await this.checkProductAccess(
      id,
      userId,
    );

    await this.prisma.shopProduct.delete({
      where: {
        id,
      },
    });

    return {
      message: 'Produit supprimé avec succès.',
    };
  }
}
