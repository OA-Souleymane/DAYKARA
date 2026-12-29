import { protectMissionText, readPrivateWorkText } from "../missions/mission-contact-policy";
import { notifyWork, notifyWorkAccepted } from "../notifications/work-notices";
import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { CancellationRequestStatus, CommissionStatus, ContactRequestStatus, LegalDocumentType, Prisma, ProviderVerificationStatus, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { WalletOperationsService } from '../wallet/wallet-operations.service';
import { PlatformSettingsService } from '../platform-settings/platform-settings.service';

type CreateContactRequestData = {
  providerId: string; clientId?: string | null;
  guestName?: string; guestPhone?: string; guestEmail?: string; documentIds?: string[];
  title: string; description: string; city?: string; district?: string; budget?: number;
};

@Injectable()
export class ContactRequestsService {
  constructor(private readonly prisma: PrismaService,
    private readonly operations: WalletOperationsService,
    private readonly settings: PlatformSettingsService) {}

  private readonly include = { client: { select: { id: true, fullName: true, email: true, phone: true } }, provider: { select: { id: true, jobTitle: true, category: true, user: { select: { id: true, fullName: true } } } } } as const;

  private async provider(tx: Prisma.TransactionClient, userId: string, approved = false) {
    if (approved) await tx.$queryRaw`SELECT id FROM "ProviderProfile" WHERE "userId" = ${userId} FOR UPDATE`;
    const p = await tx.providerProfile.findUnique({ where: { userId }, include: { user: { select: { role: true } } } });
    if (!p || p.user.role !== UserRole.PROVIDER) throw new ForbiddenException('Compte prestataire requis.');
    if (approved && p.isHidden) throw new ForbiddenException({ code: 'PROVIDER_HIDDEN', message: 'Votre profil est masqué. Vous ne pouvez pas accepter de nouvelles prestations.' });
    if (approved && (!p.isVerified || p.verificationStatus !== ProviderVerificationStatus.APPROVED)) throw new ForbiddenException({ code: 'PROVIDER_APPROVAL_REQUIRED', message: 'Votre profil professionnel doit être validé par DAYKARA avant d’accepter une prestation.' });
    return p;
  }

  private async request(tx: Prisma.TransactionClient, id: string) {
    const r = await tx.contactRequest.findUnique({ where: { id }, include: this.include });
    if (!r) throw new NotFoundException('Demande introuvable.');
    return r;
  }

  private async owned(tx: Prisma.TransactionClient, userId: string, id: string, approved = false) {
    const p = await this.provider(tx, userId, approved);
    const r = await this.request(tx, id);
    if (r.providerId !== p.id) throw new ForbiddenException('Demande non attribuee a votre compte.');
    return { p, r };
  }

  private safe(r: Awaited<ReturnType<ContactRequestsService['request']>>) {
    const visible = r.status === ContactRequestStatus.ACCEPTED || r.status === ContactRequestStatus.COMPLETED;
    return { ...r, guestPhone: visible ? r.guestPhone : null, guestEmail: visible ? r.guestEmail : null,
      client: r.client ? { ...r.client, phone: visible ? r.client.phone : null, email: visible ? r.client.email : null } : null };
  }

  private async withPrivateText(tx: Prisma.TransactionClient, r: Awaited<ReturnType<ContactRequestsService["request"]>>) {
    const safe = this.safe(r);
    if (r.status !== ContactRequestStatus.ACCEPTED && r.status !== ContactRequestStatus.COMPLETED) return safe;
    const privateText = readPrivateWorkText((await tx.workPrivateText.findUnique({
      where: { contactRequestId: r.id }, select: { original: true },
    }))?.original);
    return { ...safe, privateText };
  }

  private async pricing(tx: Prisma.TransactionClient, budget: number | null, usedAt: Date | null, useFreeTrial = false) {
    if (budget === null || !Number.isSafeInteger(budget) || budget <= 0 || budget > 2147483647) throw new BadRequestException('Un montant positif doit etre fixe par le client.');
    const s = await tx.platformSettings.upsert({ where: { id: 'global' }, update: {}, create: { id: 'global' } });
    const nominalCommission = this.settings.calculateCommission(budget, s.commissionRateBps);
    const freeTrialAvailable = !usedAt && nominalCommission > 0 && nominalCommission <= s.freeTrialMaxCommission;
    if (useFreeTrial && !freeTrialAvailable) throw new ConflictException('Essai gratuit indisponible pour cette prestation.');
    const usesFreeTrial = freeTrialAvailable && useFreeTrial;
    const commissionAmount = usesFreeTrial ? 0 : nominalCommission;
    const clientTotalAmount = budget;
    if (clientTotalAmount > 2147483647) throw new BadRequestException('Montant total trop eleve.');
    return { freeTrialAvailable, minimumWalletBalance: s.minimumWalletBalance, snapshot: { serviceAmount: budget - commissionAmount, commissionRateBps: s.commissionRateBps, nominalCommission, commissionAmount, clientTotalAmount, usesFreeTrial, commissionStatus: usesFreeTrial ? CommissionStatus.WAIVED : CommissionStatus.RESERVED } };
  }

  private balances(w: { balance: number; reservedBalance: number }) {
    return { balance: w.balance, reservedBalance: w.reservedBalance, availableBalance: w.balance - w.reservedBalance };
  }

  async create(data: CreateContactRequestData) {
    const providerId = data.providerId?.trim(), title = data.title?.trim(), description = data.description?.trim();
    if (!providerId || !title || !description) throw new BadRequestException('Prestataire, titre et description obligatoires.');
    if (data.budget == null || !Number.isSafeInteger(data.budget) || data.budget <= 0 || data.budget > 2147483647) {
      throw new BadRequestException('Le montant de la prestation doit être un entier strictement positif.');
    }
    return this.operations.runTransaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "ProviderProfile" WHERE id = ${providerId} FOR UPDATE`;
      const p = await tx.providerProfile.findUnique({ where: { id: providerId }, include: { wallet: true, user: { select: { role: true } } } });
      if (!p || p.isHidden || p.user.role !== UserRole.PROVIDER ||
        !p.isVerified || p.verificationStatus !== ProviderVerificationStatus.APPROVED) {
        throw new NotFoundException('Prestataire introuvable ou actuellement indisponible.');
      }
      // Une mission publique ou une demande directe active bloque les nouvelles demandes.
      const activeWork = await tx.providerActiveWork.findUnique({
        where: { providerId: p.id },
        select: { providerId: true },
      });
      if (activeWork) {
        throw new ConflictException('Ce prestataire a déjà une mission en cours.');
      }
      const s = await tx.platformSettings.upsert({ where: { id: 'global' }, update: {}, create: { id: 'global' } });
      const minimumWalletBalance = Math.max(1, s.minimumWalletBalance);
      if (
        !p.wallet ||
        p.wallet.reservedBalance < 0 ||
        p.wallet.balance < p.wallet.reservedBalance ||
        p.wallet.balance - p.wallet.reservedBalance < minimumWalletBalance
      ) {
        throw new BadRequestException('Ce prestataire est actuellement indisponible.');
      }
      if (data.clientId) {
        const client = await tx.user.findUnique({ where: { id: data.clientId } });
        if (!client || client.role !== UserRole.CLIENT || client.id === p.userId) throw new ForbiddenException('Compte client requis.');
      } else if (!data.guestName?.trim() || (!data.guestPhone?.trim() && !data.guestEmail?.trim())) throw new BadRequestException('Nom et telephone ou email obligatoires.');
      // Les visiteurs doivent accepter toutes les versions actuellement publiees.
      let guestDocumentIds: string[] = [];
      if (!data.clientId) {
        const ids = data.documentIds;
        if (!Array.isArray(ids) || ids.length !== 3 || new Set(ids).size !== 3 || ids.some(id => typeof id !== 'string')) {
          throw new BadRequestException({ code: 'LEGAL_ACCEPTANCE_REQUIRED', message: 'Veuillez accepter les trois documents juridiques.' });
        }
        const publications = await tx.legalPublication.findMany({ select: { type: true, documentId: true } });
        if (publications.length !== Object.values(LegalDocumentType).length) {
          throw new ServiceUnavailableException({ code: 'LEGAL_DOCUMENTS_UNAVAILABLE', message: 'Les documents juridiques ne sont pas tous disponibles.' });
        }
        if (publications.some(publication => !ids.includes(publication.documentId))) {
          throw new ConflictException({ code: 'LEGAL_DOCUMENTS_CHANGED', message: 'Les documents juridiques ont change. Veuillez les consulter et les accepter a nouveau.' });
        }
        guestDocumentIds = publications.map(publication => publication.documentId);
      }
      const { publicText, original } = protectMissionText({ title, description, city: data.city?.trim() || null, district: data.district?.trim() || null });
      const contactRequest = await tx.contactRequest.create({ data: { providerId, clientId: data.clientId || null, guestName: data.clientId ? null : data.guestName?.trim() || null, guestPhone: data.clientId ? null : data.guestPhone?.trim() || null, guestEmail: data.clientId ? null : data.guestEmail?.trim() || null, ...publicText, budget: data.budget ?? null, ...(original ? { privateText: { create: { original } } } : {}) }, include: this.include });
      await notifyWork(tx, p.userId, "CONTACT_REQUEST_RECEIVED", "Nouvelle demande de mission",
        "Un client vous a confié une demande de prestation. Consultez-la pour l’accepter ou la refuser.", { contactRequestId: contactRequest.id });
      if (guestDocumentIds.length) {
        await tx.guestLegalAcceptance.createMany({
          data: guestDocumentIds.map(documentId => ({ contactRequestId: contactRequest.id, documentId })),
        });
      }
      return { message: 'Votre demande a ete envoyee au prestataire.', contactRequest: this.safe(contactRequest) };
    });
  }

  // Consultation des demandes par leur client proprietaire.
  private async ensureClient(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { role: true },
    });
    if (user?.role !== UserRole.CLIENT) {
      throw new ForbiddenException('Compte client requis.');
    }
  }

  async findMyRequests(userId: string) {
    await this.ensureClient(userId);
    const requests = await this.prisma.contactRequest.findMany({
      where: { clientId: userId },
      include: this.include,
      orderBy: { createdAt: 'desc' },
    });
    return {
      total: requests.length,
      requests: requests.map(r => this.safe(r)),
    };
  }

  async findMyRequestById(userId: string, requestId: string) {
    await this.ensureClient(userId);
    const request = await this.prisma.contactRequest.findFirst({
      where: { id: requestId, clientId: userId },
      include: this.include,
    });
    if (!request) {
      throw new NotFoundException('Demande introuvable.');
    }
    return this.safe(request);
  }

  async findReceivedRequests(userId: string) {
    return this.operations.runTransaction(async tx => {
    const p = await this.provider(tx, userId);
    const requests = await tx.contactRequest.findMany({ where: { providerId: p.id }, include: this.include, orderBy: { createdAt: 'desc' } });
    const w = await tx.providerWallet.findUnique({ where: { providerId: p.id } });
    return { ...this.balances(w ?? { balance: 0, reservedBalance: 0 }), total: requests.length, requests: await Promise.all(requests.map(r => this.withPrivateText(tx, r))) };
    });
  }

  async getEligibility(userId: string, requestId: string, useFreeTrial = false) {
    if (typeof useFreeTrial !== 'boolean') throw new BadRequestException('Choix de l’essai gratuit invalide.');
    return this.operations.runTransaction(async tx => {
      const { p, r } = await this.owned(tx, userId, requestId, true);
      const { snapshot, minimumWalletBalance, freeTrialAvailable } = await this.pricing(tx, r.budget, p.freeTrialUsedAt, useFreeTrial);
      const w = await this.operations.getOrCreateWallet(tx, p.id);
      const active = await tx.providerActiveWork.findUnique({ where: { providerId: p.id } });
      const availableBalance = w.balance - w.reservedBalance;
      const requiredBalance = snapshot.usesFreeTrial ? 0 : Math.max(minimumWalletBalance, snapshot.commissionAmount + 1);
      return { ...snapshot, freeTrialAvailable, providerNetAmount: snapshot.serviceAmount, minimumWalletBalance, ...this.balances(w), requiredBalance, missingAmount: Math.max(0, requiredBalance - availableBalance), hasActiveWork: !!active, canAccept: !active && r.status === ContactRequestStatus.PENDING && !r.gemConsumed && availableBalance >= requiredBalance };
    });
  }

  async accept(userId: string, requestId: string, useFreeTrial = false) {
    if (typeof useFreeTrial !== 'boolean') throw new BadRequestException('Choix de l’essai gratuit invalide.');
    return this.operations.runTransaction(async tx => {
      const { p, r } = await this.owned(tx, userId, requestId, true);
      const alreadyAccepted = r.status === ContactRequestStatus.ACCEPTED || r.status === ContactRequestStatus.COMPLETED;
      if (!alreadyAccepted) {
        if (r.status !== ContactRequestStatus.PENDING || r.gemConsumed) throw new ConflictException('Demande indisponible.');
        const { snapshot, minimumWalletBalance } = await this.pricing(tx, r.budget, p.freeTrialUsedAt, useFreeTrial);
        await this.operations.createActiveWork(tx, p.id, { contactRequestId: requestId });
        await this.operations.reserveCommission(tx, p.id, snapshot.commissionAmount, minimumWalletBalance, snapshot.usesFreeTrial, { contactRequestId: requestId });
        await tx.contactRequest.update({ where: { id: requestId }, data: { ...snapshot, status: ContactRequestStatus.ACCEPTED, acceptedAt: new Date() } });
        await notifyWorkAccepted(tx, { clientId: r.clientId, guestEmail: r.guestEmail, contactRequestId: requestId });
      }
      const w = await this.operations.getOrCreateWallet(tx, p.id);
      return { message: alreadyAccepted ? 'Demande deja acceptee.' : 'Demande acceptee. Aucun debit definitif.', alreadyAccepted, ...this.balances(w), missionsDone: p.missionsDone, contactRequest: await this.withPrivateText(tx, await this.request(tx, requestId)) };
    });
  }

  async reject(userId: string, requestId: string) {
    return this.operations.runTransaction(async tx => {
      const { p, r } = await this.owned(tx, userId, requestId);
      if (r.status !== ContactRequestStatus.PENDING) throw new ConflictException('Demande deja traitee.');
      const updated = await tx.contactRequest.update({ where: { id: requestId }, data: { status: ContactRequestStatus.REJECTED, rejectedAt: new Date() }, include: this.include });
      const w = await this.operations.getOrCreateWallet(tx, p.id);
      return { message: 'Demande refusee.', ...this.balances(w), contactRequest: this.safe(updated) };
    });
  }

  async complete(userId: string, requestId: string) {
    return this.operations.runTransaction(async tx => {
      const { p, r } = await this.owned(tx, userId, requestId);
      if (r.status === ContactRequestStatus.COMPLETED || (r.status === ContactRequestStatus.ACCEPTED && r.gemConsumed && r.commissionStatus === CommissionStatus.NOT_SET)) return { message: 'Demande deja terminee (historique conserve).', alreadyCompleted: true, contactRequest: await this.withPrivateText(tx, r) };
      if (r.status !== ContactRequestStatus.ACCEPTED || r.cancellationStatus === CancellationRequestStatus.PENDING) throw new ConflictException('Cloture impossible.');
      if (r.usesFreeTrial) await this.operations.consumeFreeTrial(tx, p.id, { contactRequestId: requestId });
      else await this.operations.debitCommission(tx, p.id, { contactRequestId: requestId });
      const updated = await tx.contactRequest.update({ where: { id: requestId }, data: { status: ContactRequestStatus.COMPLETED, completedAt: new Date(), commissionStatus: r.usesFreeTrial ? CommissionStatus.WAIVED : CommissionStatus.DEBITED, commissionDebitedAt: !r.usesFreeTrial && (r.commissionAmount ?? 0) > 0 ? new Date() : null }, include: this.include });
      await tx.providerProfile.update({ where: { id: p.id }, data: { missionsDone: { increment: 1 } } });
      await this.operations.releaseActiveWork(tx, p.id, { contactRequestId: requestId });
      const w = await this.operations.getOrCreateWallet(tx, p.id);
      return { message: 'Prestation terminee.', alreadyCompleted: false, ...this.balances(w), contactRequest: await this.withPrivateText(tx, updated) };
    });
  }

  async cancel(userId: string, requestId: string) {
    return this.operations.runTransaction(async tx => {
      const r = await this.request(tx, requestId);
      if (!r.clientId || r.clientId !== userId) throw new ForbiddenException('Client proprietaire requis.');
      if (r.status === ContactRequestStatus.CANCELLED) return r;
      if (r.status !== ContactRequestStatus.PENDING) throw new ConflictException('Une demande acceptee necessite une autorisation.');
      return tx.contactRequest.update({ where: { id: requestId }, data: { status: ContactRequestStatus.CANCELLED, cancelledAt: new Date() }, include: this.include });
    });
  }

  async requestCancellation(userId: string, requestId: string, dto: { reason: string }) {
    const reason = dto.reason?.trim();
    if (!reason || reason.length < 5 || reason.length > 1000) throw new BadRequestException('Motif invalide.');
    return this.operations.runTransaction(async tx => {
      const r = await this.request(tx, requestId);
      if (!r.clientId || r.clientId !== userId) throw new ForbiddenException('Client proprietaire requis.');
      if (r.status !== ContactRequestStatus.ACCEPTED || r.commissionStatus === CommissionStatus.NOT_SET || r.cancellationStatus === CancellationRequestStatus.PENDING) throw new ConflictException('Demande impossible.');
      return tx.contactRequest.update({ where: { id: requestId }, data: { cancellationStatus: CancellationRequestStatus.PENDING, cancellationReason: reason, cancellationRequestedAt: new Date(), cancellationReviewedAt: null, cancellationReviewedBy: null, cancellationReviewNote: null }, include: this.include });
    });
  }

  async reviewCancellation(userId: string, requestId: string, approved: boolean, dto: { note: string }) {
    const note = dto.note?.trim();
    if (!note || note.length < 5 || note.length > 1000) throw new BadRequestException('Note invalide.');
    return this.operations.runTransaction(async tx => {
      const admin = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (admin?.role !== UserRole.ADMIN) throw new ForbiddenException('Administrateur requis.');
      const r = await this.request(tx, requestId);
      if (r.status !== ContactRequestStatus.ACCEPTED || r.cancellationStatus !== CancellationRequestStatus.PENDING) throw new ConflictException('Aucune annulation a traiter.');
      if (approved) {
        if (!r.usesFreeTrial) await this.operations.releaseCommission(tx, r.providerId, { contactRequestId: requestId });
        await this.operations.releaseActiveWork(tx, r.providerId, { contactRequestId: requestId });
      }
      return tx.contactRequest.update({ where: { id: requestId }, data: { cancellationStatus: approved ? CancellationRequestStatus.APPROVED : CancellationRequestStatus.REJECTED, cancellationReviewedAt: new Date(), cancellationReviewedBy: userId, cancellationReviewNote: note, ...(approved ? { status: ContactRequestStatus.CANCELLED, cancelledAt: new Date(), commissionStatus: CommissionStatus.RELEASED } : {}) }, include: this.include });
    });
  }
}
