
import {
  Controller,
  Get,
  Put,
  Patch,
  Delete,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  ParseIntPipe,
} from '@nestjs/common';

import { UserRole } from '@prisma/client';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

import {
  ShopOpeningHoursService,
} from './shop-opening-hours.service';

import {
  SetShopOpeningHoursDto,
} from './dto/set-shop-opening-hours.dto';

import {
  UpdateShopOpeningHourDto,
} from './dto/update-shop-opening-hour.dto';

type AuthenticatedRequest = {
  user: {
    id: string;
    role: UserRole;
  };
};

@Controller('shops')
export class ShopOpeningHoursController {
  constructor(
    private readonly shopOpeningHoursService:
      ShopOpeningHoursService,
  ) {}

  // =====================================================
  // CONSULTER LES HORAIRES PUBLICS D'UNE BOUTIQUE
  // =====================================================

  @Get(':shopId/opening-hours')
  findOpeningHours(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,
  ) {
    return this.shopOpeningHoursService
      .findOpeningHours(shopId);
  }

  // =====================================================
  // CONSULTER LE STATUT ACTUEL D'OUVERTURE
  // =====================================================

  @Get(':shopId/opening-status')
  findOpeningStatus(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,
  ) {
    return this.shopOpeningHoursService
      .findOpeningStatus(shopId);
  }

  // =====================================================
  // CONSULTER LES HORAIRES EN MODE GESTION
  // =====================================================

  @Get(':shopId/opening-hours/manage')
  @UseGuards(JwtAuthGuard)
  findManagedOpeningHours(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopOpeningHoursService
      .findManagedOpeningHours(
        shopId,
        req.user.id,
      );
  }

  // =====================================================
  // CONFIGURER LES HORAIRES DE TOUTE LA SEMAINE
  // =====================================================

  @Put(':shopId/opening-hours')
  @UseGuards(JwtAuthGuard)
  setOpeningHours(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Body() dto: SetShopOpeningHoursDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopOpeningHoursService
      .setOpeningHours(
        shopId,
        dto,
        req.user.id,
      );
  }

  // =====================================================
  // MODIFIER LES HORAIRES D'UNE JOURNÉE
  // =====================================================

  @Patch(':shopId/opening-hours/:dayOfWeek')
  @UseGuards(JwtAuthGuard)
  updateOpeningHour(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Param('dayOfWeek', ParseIntPipe)
    dayOfWeek: number,

    @Body() dto: UpdateShopOpeningHourDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopOpeningHoursService
      .updateOpeningHour(
        shopId,
        dayOfWeek,
        dto,
        req.user.id,
      );
  }

  // =====================================================
  // SUPPRIMER TOUS LES HORAIRES D'UNE BOUTIQUE
  // =====================================================

  @Delete(':shopId/opening-hours')
  @UseGuards(JwtAuthGuard)
  deleteOpeningHours(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopOpeningHoursService
      .deleteOpeningHours(
        shopId,
        req.user.id,
      );
  }
}
