import { Prisma } from '@prisma/client';
import { ForbiddenException } from '@nestjs/common';
export async function requireAdminPermission(tx: Prisma.TransactionClient, actorId: string, permission: string) {
  const actor = await tx.user.findFirst({where:{id:actorId,role:'ADMIN',adminEnabled:true,isEmailVerified:true},select:{id:true,fullName:true,adminRoles:{where:{role:{isActive:true}},include:{role:{include:{permissions:{include:{permission:true}}}}}}}});
  if (!actor) throw new ForbiddenException('Acces administrateur requis.');
  const roles = actor.adminRoles.map(m=>m.role.code);
  if (!roles.includes('SUPER_ADMIN') && !actor.adminRoles.some(m=>m.role.permissions.some(p=>p.permission.code===permission))) throw new ForbiddenException('Permission insuffisante.');
  return {actorId:actor.id,actorName:actor.fullName,actorRoles:roles};
}
export async function auditMutation(tx: Prisma.TransactionClient, actor: Awaited<ReturnType<typeof requireAdminPermission>>, action:string,targetType:string,targetId:string,beforeData:Prisma.InputJsonValue,afterData:Prisma.InputJsonValue) {
  await tx.adminAuditLog.create({data:{...actor,action,targetType,targetId,beforeData,afterData,outcome:'SUCCESS'}});
}
export function snapshot(value:unknown): Prisma.InputJsonValue { return JSON.parse(JSON.stringify(value ?? {})); }
