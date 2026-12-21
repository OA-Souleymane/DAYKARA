import { requireAdminPermission, auditMutation, snapshot } from '../admin-security/audit-transaction';
import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

import { CreateShopCategoryDto } from './dto/create-shop-category.dto';
import { UpdateShopCategoryDto } from './dto/update-shop-category.dto';
import { Prisma, ShopType, ShopVerificationStatus } from '@prisma/client';
import { randomUUID } from 'node:crypto';

import { CreateShopDto } from './dto/create-shop.dto';
import { UpdateShopDto } from './dto/update-shop.dto';
import { SearchShopsDto } from './dto/search-shops.dto';

const publicShopSelect = {
  id: true,
  name: true,
  slug: true,
  description: true,
  type: true,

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

  logoUrl: true,
  coverUrl: true,
  images: true,

  offersSales: true,
  offersRental: true,
  offersDelivery: true,
  offersWholesale: true,

  verificationStatus: true,
  isFeatured: true,
  featuredUntil: true,

  viewsCount: true,
  createdAt: true,

  category: {
    select: {
      id: true,
      name: true,
      slug: true,
      icon: true,
      color: true,
    },
  },

  openingHours: {
    orderBy: {
      dayOfWeek: 'asc',
    },
  },

  _count: {
    select: {
      products: {
        where: { isActive: true },
      },
      rentalEquipments: {
        where: {
          isActive: true,
          isAvailable: true,
        },
      },
      reviews: {
        where: { status: 'APPROVED' },
      },
    },
  },
} satisfies Prisma.ShopSelect;

@Injectable()
export class ShopsService {
  constructor(private readonly prisma: PrismaService) {}


  // =====================================================
// CRÉER UNE BOUTIQUE
// =====================================================

async createShop(
  dto: CreateShopDto,
  ownerId: string | null = null,
  adminId?: string,
) {
  return this.prisma.$transaction(async tx => {
  const auditActor = ownerId === null ? await requireAdminPermission(tx, adminId ?? '', 'shops.create') : null;
  const name = dto.name.trim();
  const city = dto.city.trim();

  if (name.length < 2 || city.length < 2) {
    throw new BadRequestException(
      'Le nom et la ville sont obligatoires.',
    );
  }

  const category = await tx.shopCategory.findFirst({
    where: {
      id: dto.categoryId,
      isActive: true,
    },
  });

  if (!category) {
    throw new NotFoundException(
      'Catégorie introuvable ou désactivée.',
    );
  }

  if (
    (dto.latitude == null) !==
    (dto.longitude == null)
  ) {
    throw new BadRequestException(
      'La latitude et la longitude doivent être renseignées ensemble.',
    );
  }

  const baseSlug = (dto.slug || name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  let slug = baseSlug || 'boutique';

  const existing = await tx.shop.findUnique({
    where: { slug },
  });

  if (existing) {
    slug = `${slug}-${randomUUID().slice(0, 8)}`;
  }

  const type = dto.type ?? ShopType.RETAIL;

  try {
    const shop = await tx.shop.create({
      data: {
        ownerId,
        categoryId: dto.categoryId,

        name,
        slug,
        description: dto.description?.trim(),

        type,

        phone: dto.phone,
        whatsapp: dto.whatsapp,
        email: dto.email,
        website: dto.website,

        country: dto.country?.trim() || 'Mali',
        city,
        district: dto.district?.trim(),
        address: dto.address?.trim(),

        latitude: dto.latitude,
        longitude: dto.longitude,

        logoUrl: dto.logoUrl,
        coverUrl: dto.coverUrl,
        images: dto.images ?? [],

        registrationNumber: dto.registrationNumber,
        taxNumber: dto.taxNumber,

        offersSales:
          dto.offersSales ?? (type !== ShopType.RENTAL),

        offersRental:
          dto.offersRental ??
          (type === ShopType.RENTAL ||
            type === ShopType.MIXED),

        offersDelivery: dto.offersDelivery ?? false,

        offersWholesale:
          dto.offersWholesale ??
          (type === ShopType.WHOLESALE ||
            type === ShopType.SUPPLIER),

        verificationStatus: 'PENDING',

        isActive: true,
        isFeatured: false,
        viewsCount: 0,
      },
      select: publicShopSelect,
    });

    if (auditActor) await auditMutation(tx, auditActor, 'SHOP_CREATE', 'Shop', shop.id, {}, snapshot(shop));
    return {
      message:
        'Boutique enregistrée. Elle est en attente de validation.',
      shop,
    };
  } catch (error) {
    if ((error as { code?: string }).code === 'P2002') {
      throw new ConflictException(
        'Cet identifiant de boutique est déjà utilisé.',
      );
    }

    throw error;
  }
}, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
}
  // =====================================================
  // CRÉER UNE CATÉGORIE
  // =====================================================

  async createCategory(dto: CreateShopCategoryDto, adminId: string) {
    return this.prisma.$transaction(async tx => {
    const auditActor = await requireAdminPermission(tx, adminId, 'shop_categories.create');

    const name = dto.name.trim();
    const slug = dto.slug.trim().toLowerCase();

    const existing = await tx.shopCategory.findFirst({
      where: {
        OR: [
          { name: { equals: name, mode: 'insensitive' } },
          { slug },
        ],
      },
    });

    if (existing) {
      throw new ConflictException(
        'Cette catégorie existe déjà.',
      );
    }

    try {
      const after = await tx.shopCategory.create({
        data: {
          name,
          slug,
          description: dto.description?.trim(),
          icon: dto.icon,
          color: dto.color,
          isActive: dto.isActive ?? true,
          displayOrder: dto.displayOrder ?? 0,
        },
      });
      await auditMutation(tx, auditActor, 'SHOP_CATEGORIES_CREATE', 'ShopCategory', after.id, {}, snapshot(after));
      return after;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException(
          'Cette catégorie existe déjà.',
        );
      }

      throw error;
    }
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }

  // =====================================================
  // CATÉGORIES PUBLIQUES
  // =====================================================

  async findAllCategories() {
    return this.prisma.shopCategory.findMany({
      where: {
        isActive: true,
      },
      orderBy: [
        { displayOrder: 'asc' },
        { name: 'asc' },
      ],
      select: {
        id: true,
        name: true,
        slug: true,
        description: true,
        icon: true,
        color: true,
        displayOrder: true,

        _count: {
          select: {
            shops: {
              where: {
                isActive: true,
                verificationStatus: 'APPROVED',
              },
            },
          },
        },
      },
    });
  }

  // =====================================================
  // TOUTES LES CATÉGORIES - ADMIN
  // =====================================================

  async findAllAdminCategories() {
    return this.prisma.shopCategory.findMany({
      orderBy: [
        { displayOrder: 'asc' },
        { name: 'asc' },
      ],
      include: {
        _count: {
          select: {
            shops: true,
          },
        },
      },
    });
  }

  // =====================================================
  // RECHERCHER UNE CATÉGORIE PAR ID
  // =====================================================

  async findCategoryById(id: string) {
    const category = await this.prisma.shopCategory.findUnique({
      where: { id },
      include: {
        _count: {
          select: {
            shops: true,
          },
        },
      },
    });

    if (!category) {
      throw new NotFoundException(
        'Catégorie introuvable.',
      );
    }

    return category;
  }

  // =====================================================
  // MODIFIER UNE CATÉGORIE
  // =====================================================

  async updateCategory(
    id: string,
    dto: UpdateShopCategoryDto, adminId: string,
  ) {
    return this.prisma.$transaction(async tx => {
    const auditActor = await requireAdminPermission(tx, adminId, 'shop_categories.update');
    const before = await tx.shopCategory.findUnique({where:{id}});
    if (!before) throw new NotFoundException("Element introuvable.");

    await tx.shopCategory.findUniqueOrThrow({where:{id},include:{_count:{select:{shops:true}}}});

    const name = dto.name?.trim();
    const slug = dto.slug?.trim().toLowerCase();

    if (name !== undefined || slug !== undefined) {
      const existing = await tx.shopCategory.findFirst({
        where: {
          id: {
            not: id,
          },
          OR: [
            ...(name !== undefined
              ? [{
                  name: {
                    equals: name,
                    mode: 'insensitive' as const,
                  },
                }]
              : []),

            ...(slug !== undefined ? [{ slug }] : []),
          ],
        },
      });

      if (existing) {
        throw new ConflictException(
          'Ce nom ou ce slug est déjà utilisé.',
        );
      }
    }

    try {
      const after = await tx.shopCategory.update({
        where: { id },
        data: {
          name,
          slug,
          description: dto.description?.trim(),
          icon: dto.icon,
          color: dto.color,
          isActive: dto.isActive,
          displayOrder: dto.displayOrder,
        },
      });
      await auditMutation(tx, auditActor, 'SHOP_CATEGORIES_UPDATE', 'ShopCategory', after.id, snapshot(before), snapshot(after));
      return after;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException(
          'Ce nom ou ce slug est déjà utilisé.',
        );
      }

      throw error;
    }
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }

  // =====================================================
  // ACTIVER / DÉSACTIVER UNE CATÉGORIE
  // =====================================================

  async toggleCategoryStatus(id: string, adminId: string) {
    return this.prisma.$transaction(async tx => {
    const auditActor = await requireAdminPermission(tx, adminId, 'shop_categories.toggle');
    const before = await tx.shopCategory.findUnique({where:{id}});
    if (!before) throw new NotFoundException("Element introuvable.");

    const category = await tx.shopCategory.findUniqueOrThrow({where:{id},include:{_count:{select:{shops:true}}}});

    const updated = await tx.shopCategory.update({
      where: { id },
      data: {
        isActive: !category.isActive,
      },
    });

    await auditMutation(tx, auditActor, 'SHOP_CATEGORIES_TOGGLE', 'ShopCategory', id, snapshot(before), snapshot(updated));
    return {
      message: updated.isActive
        ? 'Catégorie activée avec succès.'
        : 'Catégorie désactivée avec succès.',

      category: updated,
    };
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }

  // =====================================================
  // SUPPRIMER UNE CATÉGORIE
  // =====================================================

  async deleteCategory(id: string, adminId: string) {
    return this.prisma.$transaction(async tx => {
    const auditActor = await requireAdminPermission(tx, adminId, 'shop_categories.delete');
    const before = await tx.shopCategory.findUnique({where:{id}});
    if (!before) throw new NotFoundException("Element introuvable.");

    const category = await tx.shopCategory.findUniqueOrThrow({where:{id},include:{_count:{select:{shops:true}}}});

    if (category._count.shops > 0) {
      throw new ConflictException(
        'Cette catégorie contient des boutiques. Vous pouvez la désactiver au lieu de la supprimer.',
      );
    }

    try {
      await tx.shopCategory.delete({
        where: { id },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2003') {
        throw new ConflictException(
          'Cette catégorie est utilisée par une boutique.',
        );
      }

      throw error;
    }

    await auditMutation(tx, auditActor, 'SHOP_CATEGORIES_DELETE', 'ShopCategory', id, snapshot(before), {});
    return {
      message: 'Catégorie supprimée avec succès.',
    };
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }

  private publicWhere(dto: SearchShopsDto, suppliersOnly = false): Prisma.ShopWhereInput {
    const q = dto.q?.trim();
    const AND: Prisma.ShopWhereInput[] = [];
    if (suppliersOnly) AND.push({ OR: [
      { type: { in: ['SUPPLIER', 'WHOLESALE'] } }, { offersWholesale: true },
    ] });
    if (q) AND.push({ OR: [
      { name: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { category: { name: { contains: q, mode: 'insensitive' } } },
      { products: { some: { isActive: true, OR: [
        { name: { contains: q, mode: 'insensitive' } },
        { brand: { contains: q, mode: 'insensitive' } },
      ] } } },
    ] });
    return {
      verificationStatus: 'APPROVED', isActive: true,
      category: { isActive: true }, categoryId: dto.categoryId,
      type: dto.type,
      city: dto.city?.trim() ? { equals: dto.city.trim(), mode: 'insensitive' } : undefined,
      district: dto.district?.trim() ? { contains: dto.district.trim(), mode: 'insensitive' } : undefined,
      offersSales: dto.offersSales, offersRental: dto.offersRental,
      offersWholesale: dto.offersWholesale, offersDelivery: dto.offersDelivery, AND,
    };
  }

  private pagination(total: number, page: number, limit: number) {
    return { total, page, limit, totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total, hasPreviousPage: page > 1 };
  }

  async findAllShops(dto: SearchShopsDto, suppliersOnly = false) {
    if (dto.latitude != null || dto.longitude != null) return this.findNearbyShops(dto, suppliersOnly);
    const page = dto.page ?? 1, limit = dto.limit ?? 20;
    const where = this.publicWhere(dto, suppliersOnly);
    const [shops, total] = await this.prisma.$transaction([
      this.prisma.shop.findMany({ where, select: publicShopSelect,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.shop.count({ where }),
    ]);
    return { shops, meta: this.pagination(total, page, limit) };
  }

  async findSuppliers(dto: SearchShopsDto) {
    return this.findAllShops(dto, true);
  }

  async findNearbyShops(dto: SearchShopsDto, suppliersOnly = false) {
    const { latitude, longitude } = dto;
    if (latitude == null || longitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
      throw new BadRequestException('Coordonnees GPS invalides.');
    }
    const radius = dto.radius ?? 25, page = dto.page ?? 1, limit = dto.limit ?? 20;
    const candidates = await this.prisma.shop.findMany({
      where: { AND: [this.publicWhere(dto, suppliersOnly), { latitude: { not: null }, longitude: { not: null } }] },
      select: publicShopSelect,
    });
    const rad = (v: number) => v * Math.PI / 180;
    const matches = candidates.flatMap(shop => {
      if (shop.latitude == null || shop.longitude == null) return [];
      const a = Math.sin(rad(shop.latitude - latitude) / 2) ** 2 + Math.cos(rad(latitude)) * Math.cos(rad(shop.latitude)) * Math.sin(rad(shop.longitude - longitude) / 2) ** 2;
      const distanceKm = 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, Math.max(0, a))));
      return distanceKm <= radius ? [{ ...shop, distanceKm }] : [];
    }).sort((a, b) => a.distanceKm - b.distanceKm || a.id.localeCompare(b.id));
    return { shops: matches.slice((page - 1) * limit, page * limit).map(s => ({ ...s, distanceKm: Math.round(s.distanceKm * 100) / 100 })), meta: this.pagination(matches.length, page, limit) };
  }

  async findShopById(id: string) {
    const shop = await this.prisma.shop.findFirst({ where: { id, ...this.publicWhere({} as SearchShopsDto) }, select: publicShopSelect });
    if (!shop) throw new NotFoundException('Boutique introuvable ou indisponible.');
    return shop;
  }

  async findMyShops(ownerId: string) {
    if (!ownerId) throw new ForbiddenException('Connexion requise.');
    return this.prisma.shop.findMany({ where: { ownerId }, include: { category: true }, orderBy: { createdAt: 'desc' } });
  }

  private async assertAdmin(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (user?.role !== 'ADMIN') throw new ForbiddenException('Acces reserve aux administrateurs.');
  }

  async findAllAdminShops(adminId: string, page = 1, limit = 20) {
    await this.assertAdmin(adminId);
    const [shops, total] = await this.prisma.$transaction([
      this.prisma.shop.findMany({ include: { category: true }, orderBy: [{ createdAt: 'desc' }, { id: 'asc' }], skip: (page - 1) * limit, take: limit }),
      this.prisma.shop.count(),
    ]);
    return { shops, meta: this.pagination(total, page, limit) };
  }

  async findAdminShopById(id: string, adminId: string) {
    await this.assertAdmin(adminId);
    return this.requireShop(id);
  }

  private async requireShop(id: string) {
    const shop = await this.prisma.shop.findUnique({ where: { id }, include: { category: true } });
    if (!shop) throw new NotFoundException('Boutique introuvable.');
    return shop;
  }

  async updateShop(id: string, dto: UpdateShopDto, actorId: string, administrative = false) {
    return this.prisma.$transaction(async tx => {
    const shop = await tx.shop.findUnique({where:{id}});
    if (!shop) throw new NotFoundException("Boutique introuvable.");
    const actor = await tx.user.findUnique({ where: { id: actorId }, select: { role: true } });
    const auditActor = administrative ? await requireAdminPermission(tx, actorId, 'shops.update') : null;
    if (!actor || (!administrative && (actor.role === 'ADMIN' || shop.ownerId !== actorId))) throw new ForbiddenException('Modification non autorisee.');
    if (!administrative && shop.verificationStatus === 'SUSPENDED') throw new ForbiddenException('Boutique suspendue.');
    if (dto.categoryId != null) {
      const category = await tx.shopCategory.findFirst({ where: { id: dto.categoryId, isActive: true } });
      if (!category) throw new NotFoundException('Categorie introuvable ou desactivee.');
    }
    const latitude = dto.latitude === undefined ? shop.latitude : dto.latitude;
    const longitude = dto.longitude === undefined ? shop.longitude : dto.longitude;
    if ((latitude == null) !== (longitude == null)) throw new BadRequestException('Renseignez les deux coordonnees GPS.');
    if (dto.name !== undefined && (!dto.name || dto.name.trim().length < 2) || dto.city !== undefined && (!dto.city || dto.city.trim().length < 2)) throw new BadRequestException('Nom ou ville invalide.');
    const data: Prisma.ShopUncheckedUpdateInput = {
      categoryId: dto.categoryId ?? undefined, name: dto.name?.trim(), slug: dto.slug ?? undefined,
      description: dto.description, type: dto.type ?? undefined, phone: dto.phone ?? undefined,
      whatsapp: dto.whatsapp, email: dto.email, website: dto.website,
      country: dto.country?.trim() || undefined, city: dto.city?.trim(), district: dto.district, address: dto.address,
      latitude, longitude, logoUrl: dto.logoUrl, coverUrl: dto.coverUrl, images: dto.images ?? undefined,
      registrationNumber: dto.registrationNumber, taxNumber: dto.taxNumber,
      offersSales: dto.offersSales ?? undefined, offersRental: dto.offersRental ?? undefined,
      offersDelivery: dto.offersDelivery ?? undefined, offersWholesale: dto.offersWholesale ?? undefined,
    };
    if (!administrative) Object.assign(data, { verificationStatus: 'PENDING', verifiedAt: null, verifiedById: null, rejectionReason: null });
    try {
      const updated = await tx.shop.update({ where: { id }, data });
      if (auditActor) await auditMutation(tx, auditActor, 'SHOP_UPDATE', 'Shop', id, snapshot(shop), snapshot(updated));
      return updated;
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') throw new ConflictException('Slug deja utilise.');
      throw error;
    }
  }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }

  async verifyShop(id: string, adminId: string, status: ShopVerificationStatus, reason?: string) {
    return this.prisma.$transaction(async tx => {
    const auditActor = await requireAdminPermission(tx, adminId, 'shops.verify');
    const before = await tx.shop.findUnique({where:{id}});
    if (!before) throw new NotFoundException("Element introuvable.");

    
    const shop = await tx.shop.findUniqueOrThrow({where:{id},include:{category:true}});
    if (!Object.values(ShopVerificationStatus).includes(status)) throw new BadRequestException('Statut invalide.');
    if (status === 'APPROVED' && !shop.category.isActive) throw new BadRequestException('La categorie est desactivee.');
    if ((status === 'REJECTED' || status === 'SUSPENDED') && !reason?.trim()) throw new BadRequestException('Motif obligatoire.');
    const after = await tx.shop.update({ where: { id }, data: {
      verificationStatus: status, verifiedById: status === 'PENDING' ? null : adminId,
      verifiedAt: status === 'APPROVED' ? new Date() : null,
      rejectionReason: status === 'REJECTED' || status === 'SUSPENDED' ? reason?.trim() : null,
    } });
      await auditMutation(tx, auditActor, 'SHOPS_VERIFY', 'Shop', after.id, snapshot(before), snapshot(after));
      return after;
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }

  async toggleShopStatus(id: string, adminId: string) {
    return this.prisma.$transaction(async tx => {
    const auditActor = await requireAdminPermission(tx, adminId, 'shops.toggle');
    const before = await tx.shop.findUnique({where:{id}});
    if (!before) throw new NotFoundException("Element introuvable.");

    
    const shop = await tx.shop.findUniqueOrThrow({where:{id},include:{category:true}});
    const after = await tx.shop.update({ where: { id }, data: { isActive: !shop.isActive } });
      await auditMutation(tx, auditActor, 'SHOPS_TOGGLE', 'Shop', after.id, snapshot(before), snapshot(after));
      return after;
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }

  async deleteShop(id: string, adminId: string) {
    return this.prisma.$transaction(async tx => {
    const auditActor = await requireAdminPermission(tx, adminId, 'shops.delete');
    const before = await tx.shop.findUnique({where:{id}});
    if (!before) throw new NotFoundException("Element introuvable.");

    
    await tx.shop.findUniqueOrThrow({where:{id},include:{category:true}});
    await tx.shop.delete({ where: { id } });
    await auditMutation(tx, auditActor, 'SHOPS_DELETE', 'Shop', id, snapshot(before), {});
    return { message: 'Boutique supprimee avec succes.' };
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }
}
