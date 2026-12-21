import { Body, Controller, Get, Patch, Post, Param, ParseUUIDPipe, Req, UseGuards, BadRequestException, ForbiddenException, ConflictException, NotFoundException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PermissionsGuard } from './permissions.guard';

type Request = { user: { id: string } };
@Controller('admin/security')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
export class SecurityManagementController {
  constructor(private readonly prisma: PrismaService) {}
  private async mutate<T>(req: Request, fn: (tx: Prisma.TransactionClient, actor: {id: string; fullName: string}) => Promise<T>) {
    return this.prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(624517301) IS NULL AS locked`;
      const actor = await tx.user.findFirst({where: {id: req.user.id, role: 'ADMIN', adminEnabled: true, adminRoles: {some: {role: {code: 'SUPER_ADMIN', isActive: true}}}}, select: {id: true, fullName: true}});
      if (!actor) throw new ForbiddenException();
      return fn(tx, actor);
    }, {isolationLevel: Prisma.TransactionIsolationLevel.Serializable});
  }
  @Get('roles') roles() { return this.prisma.adminRole.findMany({include: {permissions: {include: {permission: true}}}, orderBy: {hierarchyLevel: 'desc'}}); }
  @Get('permissions') permissions() { return this.prisma.adminPermission.findMany({orderBy: [{module: 'asc'}, {code: 'asc'}]}); }
  @Get('administrators') admins() { return this.prisma.user.findMany({where: {role: 'ADMIN'}, select: {id: true, fullName: true, email: true, adminEnabled: true, adminRoles: {include: {role: true}}}}); }
  @Get('audit') audit() { return this.prisma.adminAuditLog.findMany({orderBy: [{createdAt: 'desc'}, {id: 'desc'}], take: 100}); }
  @Get('sessions') sessions() { return this.prisma.adminSession.findMany({where: {revokedAt: null, expiresAt: {gt: new Date()}}, orderBy: {createdAt: 'desc'}, take: 100}); }
  @Post('roles') create(@Req() req: Request, @Body() body: {code: string; name: string; hierarchyLevel: number}) {
    if (!body || typeof body.code !== 'string' || !/^[A-Z][A-Z0-9_]{2,49}$/.test(body.code) || typeof body.name !== 'string' || !body.name.trim() || body.name.length > 120 || !Number.isInteger(body.hierarchyLevel) || body.hierarchyLevel < 1 || body.hierarchyLevel >= 100) throw new BadRequestException('Role invalide.');
    return this.mutate(req, async (tx, actor) => {
      const role = await tx.adminRole.create({data: {code: body.code, name: body.name.trim(), hierarchyLevel: body.hierarchyLevel}});
      await tx.adminAuditLog.create({data: {actorId: actor.id, actorName: actor.fullName, actorRoles: ['SUPER_ADMIN'], action: 'ROLE_CREATED', targetType: 'AdminRole', targetId: role.id, outcome: 'SUCCESS', afterData: {code: role.code, hierarchyLevel: role.hierarchyLevel}}});
      return role;
    });
  }
  @Patch('roles/:id/permissions') setPermissions(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string, @Body() body: {codes: string[]}) {
    if (!Array.isArray(body?.codes) || body.codes.length > 200 || body.codes.some(c => typeof c !== 'string') || new Set(body.codes).size !== body.codes.length) throw new BadRequestException('Permissions invalides.');
    return this.mutate(req, async (tx, actor) => {
      const role = await tx.adminRole.findUnique({where: {id}, include: {permissions: {include: {permission: true}}}});
      if (!role) throw new NotFoundException();
      if (role.code === 'SUPER_ADMIN') throw new ForbiddenException();
      const permissions = await tx.adminPermission.findMany({where: {code: {in: body.codes}}});
      if (permissions.length !== body.codes.length) throw new BadRequestException('Permission inconnue.');
      await tx.adminRolePermission.deleteMany({where: {roleId: id}});
      await tx.adminRolePermission.createMany({data: permissions.map(p => ({roleId: id, permissionId: p.id}))});
      await tx.adminAuditLog.create({data: {actorId: actor.id, actorName: actor.fullName, actorRoles: ['SUPER_ADMIN'], action: 'ROLE_PERMISSIONS_UPDATED', targetType: 'AdminRole', targetId: id, outcome: 'SUCCESS', beforeData: {codes: role.permissions.map(p => p.permission.code)}, afterData: {codes: body.codes}}});
      return {message: 'Permissions mises a jour.'};
    });
  }
  @Patch('administrators/:id/roles') assign(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string, @Body() body: {roleIds: string[]}) {
    if (id === req.user.id) throw new ForbiddenException();
    if (!Array.isArray(body?.roleIds) || !body.roleIds.length || body.roleIds.length > 20 || body.roleIds.some(v => typeof v !== 'string') || new Set(body.roleIds).size !== body.roleIds.length) throw new BadRequestException('Roles invalides.');
    return this.mutate(req, async (tx, actor) => {
      const user = await tx.user.findFirst({where: {id, role: 'ADMIN'}, include: {adminRoles: true}});
      if (!user) throw new NotFoundException();
      const roles = await tx.adminRole.findMany({where: {id: {in: body.roleIds}, isActive: true}});
      if (roles.length !== body.roleIds.length) throw new BadRequestException('Role inconnu ou inactif.');
      await tx.adminUserRole.deleteMany({where: {userId: id}});
      await tx.adminUserRole.createMany({data: roles.map(r => ({userId: id, roleId: r.id, assignedById: actor.id}))});
      await tx.adminSession.updateMany({where: {userId: id, revokedAt: null}, data: {revokedAt: new Date()}});
      await tx.adminAuditLog.create({data: {actorId: actor.id, actorName: actor.fullName, actorRoles: ['SUPER_ADMIN'], action: 'ADMIN_ROLES_UPDATED', targetType: 'User', targetId: id, outcome: 'SUCCESS', beforeData: {roleIds: user.adminRoles.map(r => r.roleId)}, afterData: {roleIds: body.roleIds}}});
      return {message: 'Roles attribues.'};
    });
  }
  @Patch('administrators/:id/status') status(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string, @Body() body: {enabled: boolean}) {
    if (id === req.user.id) throw new ForbiddenException();
    if (typeof body?.enabled !== 'boolean') throw new BadRequestException();
    return this.mutate(req, async (tx, actor) => {
      const user = await tx.user.findFirst({where: {id, role: 'ADMIN'}});
      if (!user) throw new NotFoundException();
      await tx.user.update({where: {id}, data: {adminEnabled: body.enabled}});
      if (!body.enabled) await tx.adminSession.updateMany({where: {userId: id, revokedAt: null}, data: {revokedAt: new Date()}});
      await tx.adminAuditLog.create({data: {actorId: actor.id, actorName: actor.fullName, actorRoles: ['SUPER_ADMIN'], action: 'ADMIN_STATUS_UPDATED', targetType: 'User', targetId: id, outcome: 'SUCCESS', beforeData: {enabled: user.adminEnabled}, afterData: {enabled: body.enabled}}});
      return {message: 'Statut mis a jour.'};
    });
  }
  @Patch('sessions/:id/revoke') revoke(@Req() req: Request, @Param('id', ParseUUIDPipe) id: string) {
    return this.mutate(req, async (tx, actor) => {
      const result = await tx.adminSession.updateMany({where: {id, revokedAt: null}, data: {revokedAt: new Date()}});
      if (!result.count) throw new ConflictException('Session absente ou revoquee.');
      await tx.adminAuditLog.create({data: {actorId: actor.id, actorName: actor.fullName, actorRoles: ['SUPER_ADMIN'], action: 'SESSION_REVOKED', targetType: 'AdminSession', targetId: id, outcome: 'SUCCESS'}});
      return {message: 'Session revoquee.'};
    });
  }
}
