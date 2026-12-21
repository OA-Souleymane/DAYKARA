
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

import { ShopProductsService } from './shop-products.service';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

import { CreateShopProductDto } from './dto/create-shop-product.dto';
import { UpdateShopProductDto } from './dto/update-shop-product.dto';
import { SearchShopProductsDto } from './dto/search-shop-products.dto';
import { FeatureShopProductDto } from './dto/feature-shop-product.dto';

type AuthenticatedRequest = {
  user: {
    id: string;
    role: UserRole;
  };
};

@Controller('shops')
export class ShopProductsController {
  constructor(
    private readonly shopProductsService: ShopProductsService,
  ) {}

  // =====================================================
  // RECHERCHE PUBLIQUE DES PRODUITS
  // =====================================================

  @Get('products')
  findAllProducts(
    @Query() dto: SearchShopProductsDto,
  ) {
    return this.shopProductsService.findAllProducts(dto);
  }

  // =====================================================
  // DÉTAIL PUBLIC D'UN PRODUIT
  // =====================================================

  @Get('products/:id')
  findProductById(
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.shopProductsService.findProductById(id);
  }

  // =====================================================
  // PRODUITS PUBLICS D'UNE BOUTIQUE
  // =====================================================

  @Get(':shopId/products')
  findShopProducts(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Query() dto: SearchShopProductsDto,
  ) {
    return this.shopProductsService.findShopProducts(
      shopId,
      dto,
    );
  }

  // =====================================================
  // GÉRER LES PRODUITS D'UNE BOUTIQUE
  // =====================================================

  @Get(':shopId/products/manage')
  @UseGuards(JwtAuthGuard)
  findManagedProducts(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Query() dto: SearchShopProductsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopProductsService.findManagedProducts(
      shopId,
      req.user.id,
      dto.page ?? 1,
      dto.limit ?? 20,
    );
  }

  // =====================================================
  // AJOUTER UN PRODUIT
  // =====================================================

  @Post(':shopId/products')
  @UseGuards(JwtAuthGuard)
  createProduct(
    @Param('shopId', ParseUUIDPipe) shopId: string,
    @Body() dto: CreateShopProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopProductsService.createProduct(
      shopId,
      dto,
      req.user.id,
    );
  }

  // =====================================================
  // MODIFIER UN PRODUIT
  // =====================================================

  @Patch('products/:id')
  @UseGuards(JwtAuthGuard)
  updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShopProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopProductsService.updateProduct(
      id,
      dto,
      req.user.id,
    );
  }

  // =====================================================
  // ACTIVER / DÉSACTIVER UN PRODUIT
  // =====================================================

  @Patch('products/:id/toggle')
  @UseGuards(JwtAuthGuard)
  toggleProductStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopProductsService.toggleProductStatus(
      id,
      req.user.id,
    );
  }

  // =====================================================
  // METTRE UN PRODUIT EN AVANT - ADMIN
  // =====================================================

  @Patch('products/:id/featured')
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.ADMIN)
  setProductFeatured(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: FeatureShopProductDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopProductsService.setProductFeatured(
      id,
      req.user.id,
      dto.isFeatured,
    );
  }

  // =====================================================
  // SUPPRIMER UN PRODUIT
  // =====================================================

  @Delete('products/:id')
  @UseGuards(JwtAuthGuard)
  deleteProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.shopProductsService.deleteProduct(
      id,
      req.user.id,
    );
  }
}
