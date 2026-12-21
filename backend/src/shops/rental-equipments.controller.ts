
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
  RentalEquipmentsService,
} from './rental-equipments.service';

import {
  JwtAuthGuard,
} from '../auth/guards/jwt-auth.guard';

import {
  CreateRentalEquipmentDto,
} from './dto/create-rental-equipment.dto';

import {
  UpdateRentalEquipmentDto,
} from './dto/update-rental-equipment.dto';

import {
  SearchRentalEquipmentsDto,
} from './dto/search-rental-equipments.dto';

type AuthenticatedRequest = {
  user: {
    id: string;
    role: UserRole;
  };
};

@Controller('shops')
export class RentalEquipmentsController {
  constructor(
    private readonly rentalEquipmentsService:
      RentalEquipmentsService,
  ) {}

  // =====================================================
  // RECHERCHE PUBLIQUE DES ÉQUIPEMENTS
  // =====================================================

  @Get('rentals')
  findAllEquipments(
    @Query() dto: SearchRentalEquipmentsDto,
  ) {
    return this.rentalEquipmentsService
      .findAllEquipments(dto);
  }

  // =====================================================
  // DÉTAIL PUBLIC D'UN ÉQUIPEMENT
  // =====================================================

  @Get('rentals/:id')
  findEquipmentById(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.rentalEquipmentsService
      .findEquipmentById(id);
  }

  // =====================================================
  // ÉQUIPEMENTS PUBLICS D'UNE BOUTIQUE
  // =====================================================

  @Get(':shopId/rentals')
  findShopEquipments(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Query() dto: SearchRentalEquipmentsDto,
  ) {
    return this.rentalEquipmentsService
      .findShopEquipments(
        shopId,
        dto,
      );
  }

  // =====================================================
  // GÉRER LES ÉQUIPEMENTS D'UNE BOUTIQUE
  // =====================================================

  @Get(':shopId/rentals/manage')
  @UseGuards(JwtAuthGuard)
  findManagedEquipments(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Query() dto: SearchRentalEquipmentsDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.rentalEquipmentsService
      .findManagedEquipments(
        shopId,
        req.user.id,
        dto.page ?? 1,
        dto.limit ?? 20,
      );
  }

  // =====================================================
  // AJOUTER UN ÉQUIPEMENT
  // =====================================================

  @Post(':shopId/rentals')
  @UseGuards(JwtAuthGuard)
  createEquipment(
    @Param('shopId', ParseUUIDPipe)
    shopId: string,

    @Body() dto: CreateRentalEquipmentDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.rentalEquipmentsService
      .createEquipment(
        shopId,
        dto,
        req.user.id,
      );
  }

  // =====================================================
  // MODIFIER UN ÉQUIPEMENT
  // =====================================================

  @Patch('rentals/:id')
  @UseGuards(JwtAuthGuard)
  updateEquipment(
    @Param('id', ParseUUIDPipe)
    id: string,

    @Body() dto: UpdateRentalEquipmentDto,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.rentalEquipmentsService
      .updateEquipment(
        id,
        dto,
        req.user.id,
      );
  }

  // =====================================================
  // ACTIVER / DÉSACTIVER UN ÉQUIPEMENT
  // =====================================================

  @Patch('rentals/:id/toggle')
  @UseGuards(JwtAuthGuard)
  toggleEquipmentStatus(
    @Param('id', ParseUUIDPipe)
    id: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.rentalEquipmentsService
      .toggleEquipmentStatus(
        id,
        req.user.id,
      );
  }

  // =====================================================
  // SUPPRIMER UN ÉQUIPEMENT
  // =====================================================

  @Delete('rentals/:id')
  @UseGuards(JwtAuthGuard)
  deleteEquipment(
    @Param('id', ParseUUIDPipe)
    id: string,

    @Req() req: AuthenticatedRequest,
  ) {
    return this.rentalEquipmentsService
      .deleteEquipment(
        id,
        req.user.id,
      );
  }
}
