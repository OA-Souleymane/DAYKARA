import { LegalDocumentsModule } from "../legal-documents/legal-documents.module";
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';

import { WalletModule } from '../wallet/wallet.module';
import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';

import { MissionsController } from './missions.controller';
import { MissionsService } from './missions.service';
import { GuestMissionRateGuard } from './guest-mission-rate.guard';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    WalletModule,
    PlatformSettingsModule,
    LegalDocumentsModule,
  ],

  controllers: [
    MissionsController,
  ],

  providers: [
    MissionsService,
    GuestMissionRateGuard,
  ],

  exports: [
    MissionsService,
  ],
})
export class MissionsModule {}