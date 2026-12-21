import { Injectable, OnApplicationBootstrap } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { UserRole } from '@prisma/client';

export const ROLE_DEFINITIONS = [
  ['SUPER_ADMIN', 'Super administrateur', 100],
  ['OPERATIONS_ADMIN', 'Administrateur operationnel', 80],
  ['FINANCE_ADMIN', 'Administrateur financier', 80],
  ['SUPPORT_AGENT', 'Agent assistance', 40],
  ['FINANCE_AGENT', 'Agent financier', 40],
  ['AUDITOR', 'Auditeur', 20],
] as const;

@Injectable()
export class AdminBootstrapService implements OnApplicationBootstrap {
  constructor(private readonly prisma: PrismaService) {}
  async onApplicationBootstrap() {
    await this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(624517301) IS NULL AS locked`;
      for (const [code, name, hierarchyLevel] of ROLE_DEFINITIONS) {
        await tx.adminRole.upsert({where: {code}, update: {}, create: {code, name, hierarchyLevel, isSystem: true}});
      }
      for (const code of ['payment_methods.read', 'payment_methods.manage', 'dashboard.read', 'missions.read', 'missions.photos.read', 'missions.photos.remove', 'clients.read', 'providers.read', 'providers.verify', 'providers.hide', 'providers.unhide', 'wallets.read', 'wallets.credit', 'wallets.debit', 'cancellations.read', 'admins.read', 'admins.create', 'shops.read', 'shops.create', 'shops.update', 'shops.verify', 'shops.toggle', 'shops.delete', 'shop_categories.read', 'shop_categories.create', 'shop_categories.update', 'shop_categories.toggle', 'shop_categories.delete', 'finances.read', 'finances.manage', 'legal.read', 'legal.create', 'legal.update', 'legal.publish', 'legal.acceptances.read']) {
        await tx.adminPermission.upsert({where: {code}, update: {}, create: {code, name: code, module: code.split(".")[0]}});
      }
      const role = await tx.adminRole.findUniqueOrThrow({where: {code: 'SUPER_ADMIN'}});
      if (!role.isActive) throw new Error('SUPER_ADMIN inactive');
      const count = await tx.adminUserRole.count({where: {roleId: role.id, user: {role: UserRole.ADMIN, adminEnabled: true}}});
      if (count) return;
      const email = process.env.DAYKARA_FIRST_SUPER_ADMIN_EMAIL?.trim().toLowerCase();
      if (!email) throw new Error('Configure DAYKARA_FIRST_SUPER_ADMIN_EMAIL before starting');
      const user = await tx.user.findUnique({where: {email}});
      if (!user || user.role !== UserRole.ADMIN || !user.adminEnabled || !user.isEmailVerified) throw new Error('Invalid initial super administrator');
      await tx.adminUserRole.create({data: {userId: user.id, roleId: role.id}});
      await tx.adminAuditLog.create({data: {action: 'SUPER_ADMIN_BOOTSTRAPPED', targetType: 'User', targetId: user.id, outcome: 'SUCCESS', afterData: {role: role.code}}});
    });
  }
}
