import { BadRequestException, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpdatePlatformSettingsDto } from './dto/update-platform-settings.dto';
import { requireAdminPermission, auditMutation, snapshot } from '../admin-security/audit-transaction';
@Injectable()
export class PlatformSettingsService {
 private readonly SETTINGS_ID='global';
 constructor(private readonly prisma:PrismaService){}
 private defaults(){return {id:this.SETTINGS_ID,commissionRateBps:1500,minimumWalletBalance:2000,freeTrialMaxCommission:1000};}
 async getSettings(){return this.prisma.platformSettings.upsert({where:{id:this.SETTINGS_ID},update:{},create:this.defaults()});}
 private format(settings:{commissionRateBps:number;minimumWalletBalance:number;freeTrialMaxCommission:number;updatedAt:Date}){return {commissionRate:settings.commissionRateBps/100,minimumWalletBalance:settings.minimumWalletBalance,freeTrialMaxCommission:settings.freeTrialMaxCommission,currency:'XOF',freeTrialEnabled:settings.freeTrialMaxCommission>0,updatedAt:settings.updatedAt};}
 async getPublicSettings(){return this.format(await this.getSettings());}
 async updateSettings(dto:UpdatePlatformSettingsDto,adminId:string){
  const data:{commissionRateBps?:number;minimumWalletBalance?:number;freeTrialMaxCommission?:number}={};
  if(dto.commissionRate!==undefined){if(!Number.isFinite(dto.commissionRate)||dto.commissionRate<0||dto.commissionRate>100)throw new BadRequestException('Taux de commission invalide.');data.commissionRateBps=Math.round(dto.commissionRate*100);}
  for(const key of ['minimumWalletBalance','freeTrialMaxCommission'] as const){const value=dto[key];if(value!==undefined){if(!Number.isInteger(value)||value<0||value>2147483647)throw new BadRequestException('Montant invalide.');data[key]=value;}}
  if(!Object.keys(data).length)throw new BadRequestException('Aucun parametre a modifier.');
  return this.prisma.$transaction(async tx=>{const actor=await requireAdminPermission(tx,adminId,'finances.manage');const before=await tx.platformSettings.upsert({where:{id:this.SETTINGS_ID},update:{},create:this.defaults()});const after=await tx.platformSettings.update({where:{id:this.SETTINGS_ID},data});await auditMutation(tx,actor,'FINANCIAL_SETTINGS_UPDATE','PlatformSettings',this.SETTINGS_ID,snapshot(before),snapshot(after));return {message:'Les parametres financiers ont ete mis a jour.',settings:this.format(after)};},{isolationLevel:Prisma.TransactionIsolationLevel.Serializable});
 }
 calculateCommission(serviceAmount:number,commissionRateBps:number):number{if(!Number.isSafeInteger(serviceAmount)||serviceAmount<=0||serviceAmount>2147483647)throw new BadRequestException('Montant invalide.');if(!Number.isInteger(commissionRateBps)||commissionRateBps<0||commissionRateBps>10000)throw new BadRequestException('Taux invalide.');return Math.round(serviceAmount*commissionRateBps/10000);}
 async calculateMissionPricing(serviceAmount:number,freeTrialUsedAt:Date|null){const settings=await this.getSettings();const nominalCommission=this.calculateCommission(serviceAmount,settings.commissionRateBps);const freeTrialAvailable=freeTrialUsedAt===null;const freeTrialEligible=freeTrialAvailable&&settings.freeTrialMaxCommission>0&&nominalCommission>0&&nominalCommission<=settings.freeTrialMaxCommission;const commissionAmount=freeTrialEligible?0:nominalCommission;const clientTotalAmount=serviceAmount+commissionAmount;if(clientTotalAmount>2147483647)throw new BadRequestException('Montant total invalide.');return {serviceAmount,commissionRate:settings.commissionRateBps/100,commissionRateBps:settings.commissionRateBps,nominalCommission,commissionAmount,clientTotalAmount,freeTrialAvailable,freeTrialEligible,usesFreeTrial:freeTrialEligible,freeTrialMaxCommission:settings.freeTrialMaxCommission,minimumWalletBalance:settings.minimumWalletBalance,currency:'XOF'};}
}
