import { APP_INTERCEPTOR } from '@nestjs/core';
import { AdminAccessInterceptor } from './admin-access.interceptor';
import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuthModule } from '../auth/auth.module';
import { AdminBootstrapService } from './admin-bootstrap.service';
import { PermissionsGuard } from './permissions.guard';
import { SecurityManagementController } from './security-management.controller';
@Global()
@Module({imports: [PrismaModule, AuthModule], providers: [AdminBootstrapService, PermissionsGuard, {provide: APP_INTERCEPTOR, useClass: AdminAccessInterceptor}], controllers: [SecurityManagementController], exports: [PermissionsGuard]})
export class AdminSecurityModule {}
