import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { PrismaService } from '../prisma/prisma.service';
import { WalletOperationsService } from './wallet-operations.service';

@Injectable()
export class PaySiraService {
  constructor(private readonly db: PrismaService, private readonly ops: WalletOperationsService) {}
  private master() {
    const key = process.env.DAYKARA_PAYMENT_ENCRYPTION_KEY ?? '';
    if (!/^[a-f0-9]{64}$/i.test(key)) throw new ServiceUnavailableException('Chiffrement des paiements non configuré.');
    return Buffer.from(key, 'hex');
  }
  private encrypt(value: string) {
    const iv = randomBytes(12); const cipher = createCipheriv('aes-256-gcm', this.master(), iv);
    const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [iv, cipher.getAuthTag(), body].map(x => x.toString('hex')).join(':');
  }
  private decrypt(value: string) {
    const [iv, tag, body] = value.split(':').map(x => Buffer.from(x, 'hex'));
    const cipher = createDecipheriv('aes-256-gcm', this.master(), iv); cipher.setAuthTag(tag);
    return Buffer.concat([cipher.update(body), cipher.final()]).toString('utf8');
  }
  async config() {
    const c = await this.db.paySiraConfig.findUnique({where: {id: 'global'}});
    return {configured: !!c, enabled: c?.enabled ?? false, mode: c ? (this.decrypt(c.encryptedKey).startsWith('ps_live_') ? 'live' : 'test') : null};
  }
  async configure(actorId: string, apiKey: string, enabled: boolean) {
    if (!/^ps_(test|live)_[A-Za-z0-9_-]+$/.test(apiKey) || apiKey.length > 512) throw new BadRequestException('Clé PaySira invalide.');
    const encryptedKey = this.encrypt(apiKey);
    await this.ops.runTransaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(624517302)`;
      const old = await tx.paySiraConfig.findUnique({where: {id: 'global'}});
      if (old && this.decrypt(old.encryptedKey) !== apiKey && await tx.walletRecharge.count({where: {paymentProvider: 'PAYSIRA', status: 'PENDING'}})) throw new ConflictException('Des recharges sont en attente. Régler ces opérations avant de changer la clé.');
      await tx.paySiraConfig.upsert({where: {id: 'global'}, create: {encryptedKey, enabled}, update: {encryptedKey, enabled}});
      await tx.adminAuditLog.create({data: {actorId, action: 'PAYSIRA_CONFIG_UPDATED', targetType: 'PaySiraConfig', targetId: 'global', outcome: 'SUCCESS', afterData: {enabled, mode: apiKey.startsWith('ps_live_') ? 'live' : 'test'}}});
    });
    return this.config();
  }
  private async call(key: string, path: string, body?: object): Promise<Record<string, unknown>> {
    try {
      const res = await fetch('https://pay.ibs-mali.com/api/v1/'+path, {method: body ? 'POST' : 'GET', headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/json'}, body: body ? JSON.stringify(body) : undefined, redirect: 'error', signal: AbortSignal.timeout(15000)});
      if (!res.ok) throw new Error('HTTP');
      const data = await res.json(); if (!data || typeof data !== 'object' || Array.isArray(data)) throw new Error('JSON'); return data;
    } catch { throw new ServiceUnavailableException('PaySira indisponible ou réponse non valide. Reprendre la même référence.'); }
  }
  private check(data: Record<string, unknown>, r: {reference: string; amount: number; currency: string; externalReference: string|null}) {
    if (data.order_reference !== r.reference || data.amount !== r.amount || data.currency !== r.currency || typeof data.payment_id !== 'string' || !data.payment_id || data.payment_id.length > 200 || (r.externalReference && data.payment_id !== r.externalReference)) throw new ConflictException('Réponse PaySira incohérente.');
    return data.payment_id;
  }
  async start(userId: string, requestId: string, amount: number, operator: string, phone?: string) {
    if (!Number.isInteger(amount) || amount < 1000 || amount > 100000 || !['Orange Money','Moov Money'].includes(operator) || (operator === 'Moov Money' && !/^223\d{8}$/.test(phone ?? ''))) throw new BadRequestException('Montant ou moyen de paiement invalide.');
    const {r,key} = await this.ops.runTransaction(async tx => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(624517302)`;
      const p = await tx.providerProfile.findUnique({where: {userId}, include: {user: true}});
      if (!p || p.user.role !== 'PROVIDER' || !p.user.isEmailVerified) throw new ForbiddenException();
      const c = await tx.paySiraConfig.findUnique({where: {id: 'global'}});
      if (!c?.enabled) throw new ServiceUnavailableException('Recharges désactivées.');
      const key = this.decrypt(c.encryptedKey); const paymentMode = key.startsWith('ps_live_') ? 'live' : 'test';
      const wallet = await this.ops.getOrCreateWallet(tx,p.id);
      const reference = `DAYKARA-${requestId.toLowerCase()}`;
      const r = await tx.walletRecharge.upsert({where: {reference}, update: {}, create: {reference, walletId: wallet.id, amount, operator, paymentProvider: 'PAYSIRA', paymentMode, requestPhone: operator === 'Moov Money' ? phone : null}});
      if (r.walletId !== wallet.id || r.amount !== amount || r.operator !== operator || r.paymentMode !== paymentMode || r.requestPhone !== (operator === 'Moov Money' ? phone : null)) throw new ConflictException('Référence déjà utilisée.');
      return {r,key};
    });
    if (r.externalReference || r.status !== 'PENDING') return this.status(userId,r.id);
    const data = await this.call(key,'payment-sessions',{order_reference:r.reference, amount:r.amount,currency:'XOF',payment_method:r.operator,items:[{name:'Recharge portefeuille DAYKARA',quantity:1,unit_price:r.amount}],...(r.requestPhone ? {customer:{phone:r.requestPhone}} : {})});
    const id = this.check(data,r); const action = data.next_action as {type?: string;url?: string}|undefined;
    const url = action?.type === 'redirect' && typeof action.url === 'string' && action.url.startsWith('https://') ? action.url : null;
    const saved = await this.db.walletRecharge.updateMany({where:{id:r.id, OR:[{externalReference:null},{externalReference:id}]},data:{externalReference:id,redirectUrl:url}});
    if (!saved.count) throw new ConflictException('Référence externe incohérente.');
    return this.status(userId,r.id);
  }
  async status(userId: string, id: string) {
    const r = await this.db.walletRecharge.findFirst({where:{id,paymentProvider:'PAYSIRA',wallet:{provider:{userId}}}});
    if (!r) throw new NotFoundException();
    const result = {id:r.id, amount:r.amount, operator:r.operator, status:r.status, mode:r.paymentMode, nextAction:r.redirectUrl ? {type:'redirect',url:r.redirectUrl} : {type:'confirm_on_phone'}};
    if (r.status !== 'PENDING' || !r.externalReference) return result;
    const c = await this.db.paySiraConfig.findUnique({where:{id:'global'}});
    if (!c) throw new ServiceUnavailableException();
    const key = this.decrypt(c.encryptedKey);
    if ((key.startsWith('ps_live_')?'live':'test') !== r.paymentMode) throw new ConflictException('Environnement différent.');
    const data = await this.call(key,`payments/${encodeURIComponent(r.externalReference)}`);
    const externalReference = this.check(data,r);
    if (data.status !== 'confirmed') return {...result, providerStatus:data.status};
    // Never credit real balances using sandbox transactions.
    if (r.paymentMode !== 'live') { await this.db.walletRecharge.updateMany({where:{id:r.id,status:'PENDING'},data:{status:'TEST_CONFIRMED'}}); return {...result,status:'TEST_CONFIRMED',providerStatus:'confirmed',testConfirmed:true}; }
    const credit = await this.ops.creditConfirmedRecharge(r.id,{amount:r.amount,currency:r.currency,paymentProvider:'PAYSIRA',externalReference});
    return {...result,status:'SUCCEEDED',balance:credit.balance,alreadyProcessed:credit.alreadyProcessed};
  }
}
