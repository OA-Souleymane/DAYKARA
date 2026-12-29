import { Injectable, ServiceUnavailableException, BadRequestException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import * as nodemailer from 'nodemailer';
@Injectable()
export class MailService {
 constructor(private readonly db: PrismaService) {}
 private key() { const k=process.env.DAYKARA_MAIL_ENCRYPTION_KEY || ''; if(!/^[a-f0-9]{64}$/i.test(k)) throw new ServiceUnavailableException('Cle de chiffrement SMTP absente'); return Buffer.from(k,'hex'); }
 private encrypt(s:string) { const iv=randomBytes(12); const c=createCipheriv('aes-256-gcm',this.key(),iv); return [iv.toString('hex'),c.update(s,'utf8','hex')+c.final('hex'),c.getAuthTag().toString('hex')].join(':'); }
 private decrypt(s:string) { const [iv,data,tag]=s.split(':'); const c=createDecipheriv('aes-256-gcm',this.key(),Buffer.from(iv,'hex')); c.setAuthTag(Buffer.from(tag,'hex')); return c.update(data,'hex','utf8')+c.final('utf8'); }
 async config() { const c=await this.db.mailConfig.findUnique({where:{id:'global'}}); return {enabled:c?.enabled??false,host:c?.host??'',port:c?.port??587,secure:c?.secure??false,user:c?.user??'',from:c?.from??'',configured:!!c?.secret,consoleAllowed:process.env.NODE_ENV!=='production'&&process.env.DAYKARA_LOG_TEST_OTP==='true'}; }
 async save(actorId:string,v:{enabled:boolean;host:string;port:number;secure:boolean;user:string;from:string;password?:string}) { const old=await this.db.mailConfig.findUnique({where:{id:'global'}}); const secret=v.password?this.encrypt(v.password):old?.secret??''; if(v.enabled&&(!secret||!v.host||!v.user||!v.from)) throw new BadRequestException('Configuration SMTP incomplete'); const {password,...fields}=v; void password; await this.db.$transaction(async tx=>{await tx.mailConfig.upsert({where:{id:'global'},create:{id:'global',...fields,secret},update:{...fields,secret}}); await tx.adminAuditLog.create({data:{actorId,action:'MAIL_CONFIG_UPDATED',targetType:'MailConfig',targetId:'global',outcome:'SUCCESS'}});}); return this.config(); }
 async send(to:string,type:string,otp?:string,force=false) { const c=await this.db.mailConfig.findUnique({where:{id:'global'}}); let status='FAILED'; try { if(!force&&!c?.enabled){ if(process.env.NODE_ENV!=='production'&&process.env.DAYKARA_LOG_TEST_OTP==='true'&&otp){console.log('[DAYKARA OTP TEST]',to,otp);status='CONSOLE';return;} throw new Error('disabled'); } if(!c?.secret) throw new Error('missing config'); const transport=nodemailer.createTransport({host:c.host,port:c.port,secure:c.secure,requireTLS:!c.secure,auth:{user:c.user,pass:this.decrypt(c.secret)},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000}); await transport.sendMail({from:{name:'DAYKARA',address:c.from},to,subject:otp?'DAYKARA - Code de verification':'DAYKARA - Test SMTP',text:otp?`Votre code DAYKARA : ${otp}. Valable 10 minutes. Ne le partagez pas.`:'La messagerie DAYKARA fonctionne.'}); status='SENT'; } catch {throw new ServiceUnavailableException('Envoi du code impossible. Reessayez plus tard.');} finally {await this.db.mailLog.create({data:{recipient:to,type,status}});} }
 async sendWorkAccepted(to: string, kind: string) {
   const c = await this.db.mailConfig.findUnique({ where: { id: 'global' } });
   let status = 'FAILED';
   try {
     if (!c?.enabled || !c.secret) throw new Error('SMTP indisponible');
     const transport = nodemailer.createTransport({host:c.host,port:c.port,secure:c.secure,requireTLS:!c.secure,auth:{user:c.user,pass:this.decrypt(c.secret)},connectionTimeout:10000,greetingTimeout:10000,socketTimeout:15000});
     try {
       await transport.sendMail({from:{name:'DAYKARA',address:c.from},to,subject: kind === 'PROVIDER_PROFILE_APPROVED' ? 'DAYKARA – Votre profil est validé !' : 'DAYKARA – Votre mission est acceptée', text: kind === 'PROVIDER_PROFILE_APPROVED' ? 'Félicitations ! Votre profil professionnel a été validé par DAYKARA. Connectez-vous à votre application pour consulter les missions de votre métier. Les règles d’éligibilité aux prestations et à l’essai gratuit restent applicables.' : 'Un prestataire a accepté votre demande DAYKARA. Il pourra vous contacter avec les informations que vous avez fournies. Ouvrez DAYKARA sur votre appareil pour suivre votre mission.'});
       status = 'SENT';
     } finally { transport.close(); }
   } finally {
     // Journalisation sans texte de mission ni coordonnées de tiers.
     await this.db.mailLog.create({data:{recipient:to,type:kind,status}}).catch(() => undefined);
   }
 }
 logs(){return this.db.mailLog.findMany({orderBy:{createdAt:'desc'},take:100});}
}
