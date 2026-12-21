import { AdminMissionsController } from "./admin-missions.controller";
import { AdminMissionsService } from "./admin-missions.service";
import { AdminMissionPhotosController } from "./admin-mission-photos.controller";
import { AdminMissionPhotosService } from "./admin-mission-photos.service";
import { PermissionsGuard } from "../admin-security/permissions.guard";
import { Module } from "@nestjs/common";

/*
 * Modules
 */

import { PrismaModule } from "../prisma/prisma.module";
import { AuthModule } from "../auth/auth.module";
import { WalletModule } from "../wallet/wallet.module";
import { MissionsModule } from "../missions/missions.module";
import { ContactRequestsModule } from "../contact-requests/contact-requests.module";

/*
 * Contrôleurs
 */

import { AdminProvidersController } from "./admin-providers.controller";
import { AdminUsersController } from "./admin-users.controller";
import { AdminDashboardController } from "./admin-dashboard.controller";
import { AdminWalletsController } from "./admin-wallets.controller";
import { AdminCancellationsController } from "./admin-cancellations.controller";

/*
 * Services
 */

import { AdminProvidersService } from "./admin-providers.service";
import { AdminUsersService } from "./admin-users.service";
import { AdminDashboardService } from "./admin-dashboard.service";
import { AdminWalletsService } from "./admin-wallets.service";
import { AdminCancellationsService } from "./admin-cancellations.service";


@Module({
  imports: [
    PrismaModule,
    AuthModule,
    WalletModule,
    MissionsModule,
    ContactRequestsModule,
  ],

  controllers: [
    AdminProvidersController,
    AdminUsersController,
    AdminDashboardController,
    AdminWalletsController,
    AdminCancellationsController,
    AdminMissionPhotosController,
    AdminMissionsController,
  ],

  providers: [
    PermissionsGuard,
    AdminProvidersService,
    AdminUsersService,
    AdminDashboardService,
    AdminWalletsService,
    AdminCancellationsService,
    AdminMissionPhotosService,
    AdminMissionsService,
  ],

  exports: [
    AdminProvidersService,
    AdminWalletsService,
    AdminCancellationsService,
  ],
})
export class AdminModule {}