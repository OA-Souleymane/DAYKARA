import { CanActivate, ExecutionContext, ForbiddenException, Injectable, SetMetadata } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../prisma/prisma.service";
export const RequirePermissions = (...codes: string[]) => SetMetadata("admin.permissions", codes);
@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(private readonly reflector: Reflector, private readonly prisma: PrismaService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    const codes = this.reflector.getAllAndOverride<string[]>("admin.permissions", [context.getHandler(), context.getClass()]) ?? [];
    if (!req.user?.id || req.user.role !== "ADMIN") throw new ForbiddenException();
    const user = await this.prisma.user.findFirst({where: {id: req.user.id, role: "ADMIN", adminEnabled: true}});
    if (!user) throw new ForbiddenException();
    const memberships = await this.prisma.adminUserRole.findMany({where: {userId: user.id, role: {isActive: true}}, include: {role: {include: {permissions: {include: {permission: true}}}}}});
    const roles = memberships.map(m => m.role.code);
    const permissions = new Set(memberships.flatMap(m => m.role.permissions.map(p => p.permission.code)));
    if (roles.includes("SUPER_ADMIN") || (codes.length > 0 && codes.every(c => permissions.has(c)))) return true;
    await this.prisma.adminAuditLog.create({data: {actorId: user.id, actorName: user.fullName, actorRoles: roles, action: "ADMIN_ACCESS_DENIED", outcome: "DENIED", targetType: context.getClass().name, reason: codes.join(", ") || "Permission non declaree"}});
    throw new ForbiddenException("Permission insuffisante.");
  }
}
