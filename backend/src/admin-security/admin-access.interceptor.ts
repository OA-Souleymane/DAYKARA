import { CallHandler, ExecutionContext, ForbiddenException, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { AuthController } from '../auth/auth.controller';

@Injectable()
export class AdminAccessInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService, private readonly reflector: Reflector) {}
  async intercept(context: ExecutionContext, next: CallHandler) {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest();
    if (req.user?.role !== 'ADMIN') return next.handle();
    const user = await this.prisma.user.findFirst({where: {id: req.user.id, role: 'ADMIN', adminEnabled: true, isEmailVerified: true}, select: {id: true, fullName: true}});
    if (!user || typeof req.user.sessionId !== 'string') throw new ForbiddenException('Session administrative invalide.');
    const session = await this.prisma.adminSession.findFirst({where: {id: req.user.sessionId, userId: user.id, revokedAt: null, expiresAt: {gt: new Date()}}, select: {id: true}});
    if (!session) throw new ForbiddenException('Session administrative invalide.');
    const memberships = await this.prisma.adminUserRole.findMany({where: {userId: user.id, role: {isActive: true}}, include: {role: {include: {permissions: {include: {permission: true}}}}}});
    const roles = memberships.map(m => m.role.code);
    if (roles.includes('SUPER_ADMIN')) return next.handle();
    const codes = this.reflector.getAllAndOverride<string[]>('admin.permissions', [context.getHandler(), context.getClass()]) ?? [];
    const permissions = new Set(memberships.flatMap(m => m.role.permissions.map(p => p.permission.code)));
    const self = context.getClass() === AuthController && context.getHandler() === AuthController.prototype.me;
    // Visibility enforcement is not complete; keep these mutations super-only.
    const restricted = ['admins.create', 'admins.read', 'providers.hide', 'providers.unhide', 'legacy.gems'];
    if (process.env.DAYKARA_ENABLE_SECONDARY_ADMINS === 'true' && roles.length > 0 && (self || (codes.length > 0 && codes.every(c => !restricted.includes(c) && permissions.has(c))))) return next.handle();
    await this.prisma.adminAuditLog.create({data: {actorId: user.id, actorName: user.fullName, actorRoles: roles, action: 'ADMIN_ACCESS_DENIED', outcome: 'DENIED', targetType: context.getClass().name, reason: codes.join(', ') || 'Route non autorisee'}});
    throw new ForbiddenException('Permission insuffisante.');
  }
}
