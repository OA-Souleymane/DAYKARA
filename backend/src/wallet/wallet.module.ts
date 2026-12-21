import { PaySiraService } from './paysira.service';
import { PaySiraController, PaySiraAdminController } from './paysira.controller';
import { Module } from '@nestjs/common';

import { PrismaModule } from '../prisma/prisma.module';

import { AuthModule } from '../auth/auth.module';

import { PlatformSettingsModule } from '../platform-settings/platform-settings.module';

import { WalletController } from './wallet.controller';

import { WalletService } from './wallet.service';

import { WalletOperationsService } from './wallet-operations.service';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    PlatformSettingsModule,
  ],

  controllers: [
    WalletController, PaySiraController, PaySiraAdminController,
  ],

  providers: [
    WalletService,
    WalletOperationsService, PaySiraService,
  ],

  exports: [
    WalletService,
    WalletOperationsService,
  ],
})
export class WalletModule {}