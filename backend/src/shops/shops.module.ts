
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

// =====================================================
// BOUTIQUES ET CATÉGORIES
// =====================================================

import { ShopsController } from './shops.controller';
import { ShopsService } from './shops.service';

// =====================================================
// PRODUITS ET MATÉRIELS EN VENTE
// =====================================================

import {
  ShopProductsController,
} from './shop-products.controller';

import {
  ShopProductsService,
} from './shop-products.service';

// =====================================================
// LOCATION DE MATÉRIEL
// =====================================================

import {
  RentalEquipmentsController,
} from './rental-equipments.controller';

import {
  RentalEquipmentsService,
} from './rental-equipments.service';

// =====================================================
// PROMOTIONS ET BONS PLANS
// =====================================================

import {
  ShopPromotionsController,
} from './shop-promotions.controller';

import {
  ShopPromotionsService,
} from './shop-promotions.service';

// =====================================================
// HORAIRES D'OUVERTURE
// =====================================================

import {
  ShopOpeningHoursController,
} from './shop-opening-hours.controller';

import {
  ShopOpeningHoursService,
} from './shop-opening-hours.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
  ],

  controllers: [
    ShopProductsController,
    RentalEquipmentsController,
    ShopPromotionsController,
    ShopOpeningHoursController,
    ShopsController,
  ],

  providers: [
    ShopsService,
    ShopProductsService,
    RentalEquipmentsService,
    ShopPromotionsService,
    ShopOpeningHoursService,
  ],

  exports: [
    ShopsService,
    ShopProductsService,
    RentalEquipmentsService,
    ShopPromotionsService,
    ShopOpeningHoursService,
  ],
})
export class ShopsModule {}
