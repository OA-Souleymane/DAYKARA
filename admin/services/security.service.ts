import { apiRequest } from './api';
export type Permission = {id:string;code:string;name:string;module:string};
export type Role = {id:string;code:string;name:string;hierarchyLevel:number;isActive:boolean;permissions:{permission:Permission}[]};
export type Administrator = {id:string;fullName:string;email:string;adminEnabled:boolean;adminRoles:{role:Role}[]};
export type Audit = {id:string;actorName:string|null;actorId:string|null;action:string;outcome:string;createdAt:string;targetType:string|null;targetId:string|null;reason:string|null;beforeData:unknown;afterData:unknown};
export type Session = {id:string;userId:string;createdAt:string;expiresAt:string;lastSeenAt:string;ipAddress:string|null;userAgent:string|null};
export type Access = {superAdmin:boolean;permissions:string[]};
export const security = <T>(path:string, method='GET', data?:unknown) => apiRequest<T>('/admin/security'+path,{authenticated:true,cache:'no-store',method,...(data===undefined?{}:{body:JSON.stringify(data)})});
export const getAccess = () => apiRequest<{adminAccess?:Access}>('/auth/me',{authenticated:true,cache:'no-store'}).then(x=>{if(!x.adminAccess) throw new Error('Installez le complément backend de la phase 3A.');return x.adminAccess;});
