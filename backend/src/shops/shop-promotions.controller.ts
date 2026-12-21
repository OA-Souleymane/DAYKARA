
import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
} from '@nestjs/common';

import { UserRole } from '@prisma/client';

import {
  ShopPromotionsService,
} from './shop-promotions.service';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';

import {
  CreateShopPromotionDto,
} from './dto/create-shop-promotion.dto';

import {
  UpdateShopPromotionDto,
} from './dto/update-shop-promotion.dto';

import {
  SearchShopPromotionsDto,
} from './dto/search-shop-promotions.dto';

type AuthenticatedRequest = {
  user: {
    id: string;
    role: UserRole;
  };
};

@Controller('shops')
export class ShopPromotionsController {
  constructor(
    private readonly shopPromotionsService:
      ShopPromotionsService,
  ) {}

  // =====================================================
  // RECHERCHE PUBLIQUE DES PROMOTIONS
  // =====================================================

  @Get('promotions')
  findAllPromotions(
    @Query() dto: SearchShopPromotionsDto,
  ) {
    return this.shopPromotionsService
      .findAllPromotions(dto);
  }

  // =====================================================
  // DÉTAIL PUBLIC D'UNE PROMOTION
  // =====================================================

  @Get('promotions/:id')
  findPromotionById(
    @Param('id', ParseUUIDPipe)
    id: string,
  ) {
    return this.shopPromotionsService
      .findPromotionById(id);
  }

  // =====================================================
  // PROMOTIONS PUBLIQUES D'UNE BOUTIQUE
  // =====================================================

  @Get(':shopId/promotions')
  findShopPromotions(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Query() dto: SearchShopPromotionsDto,
  ) {
    return this.shopPromotionsService
      .findShopPromotions(
        shopId,
        dto,
      );
  }

  // =====================================================
  // GESTION DES PROMOTIONS D'UNE BOUTIQUE
  // =====================================================

  @Get(':shopId/promotions/manage')
  @UseGuards(JwtAuthGuard)
  findManagedPromotions(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Query() dto: SearchShopPromotionsDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopPromotionsService
      .findManagedPromotions(
        shopId,
        req.user.id,
        dto.page ?? 1,
        dto.limit ?? 20,
      );
  }

  // =====================================================
  // CRÉER UNE PROMOTION
  // =====================================================

  @Post(':shopId/promotions')
  @UseGuards(JwtAuthGuard)
  createPromotion(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Body() dto: CreateShopPromotionDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopPromotionsService
      .createPromotion(
        shopId,
        dto,
        req.user.id,
      );
  }

  // =====================================================
  // MODIFIER UNE PROMOTION
  // =====================================================

  @Patch('promotions/:id')
  @UseGuards(JwtAuthGuard)
  updatePromotion(
    @Param('id', ParseUUIDPipe)
    id: string,

    @Body() dto: UpdateShopPromotionDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopPromotionsService
      .updatePromotion(
        id,
        dto,
        req.user.id,
      );
  }

  // =====================================================
  // ACTIVER / DÉSACTIVER UNE PROMOTION
  // =====================================================

  @Patch('promotions/:id/toggle')
  @UseGuards(JwtAuthGuard)
  togglePromotionStatus(
    @Param('id', ParseUUIDPipe)
    id: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopPromotionsService
      .togglePromotionStatus(
        id,
        req.user.id,
      );
  }

  // =====================================================
  // SUPPRIMER UNE PROMOTION
  // =====================================================

  @Delete('promotions/:id')
  @UseGuards(JwtAuthGuard)
  deletePromotion(
    @Param('id', ParseUUIDPipe)
    id: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopPromotionsService
      .deletePromotion(
        id,
        req.user.id,
      );
  }
}
