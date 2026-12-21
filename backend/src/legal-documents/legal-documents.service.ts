import { requireAdminPermission, auditMutation, snapshot } from '../admin-security/audit-transaction';
import { Injectable, BadRequestException, ConflictException, ForbiddenException, NotFoundException } from '@nestjs/common';
import { LegalDocumentType, LegalDocumentStatus, Prisma, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateLegalDocumentDto, UpdateLegalDocumentDto } from './dto/legal-documents.dto';

@Injectable()
export class LegalDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  private async admin(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (user?.role !== UserRole.ADMIN) throw new ForbiddenException('Accès administrateur requis.');
  }

  private async transaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    for (let attempt = 0; ; attempt++) {
      try { return await this.prisma.$transaction(fn, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }); }
      catch (e) {
        if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2034' && attempt < 2) continue;
        throw e;
      }
    }
  }

  async current() {
    const rows = await this.prisma.legalPublication.findMany({ include: { document: true }, orderBy: { type: 'asc' } });
    return rows.map(({ document: d, effectiveAt }) => ({ id: d.id, type: d.type, version: d.version, title: d.title, content: d.content, publishedAt: d.publishedAt, effectiveAt }));
  }

  async currentByType(type: LegalDocumentType) {
    const document = (await this.current()).find(d => d.type === type);
    if (!document) throw new NotFoundException('Aucune version publiée.');
    return document;
  }

  private requiredTypes(role: UserRole): LegalDocumentType[] {
    if (role === UserRole.ADMIN) return [];
    return Object.values(LegalDocumentType).filter(type =>
      role === UserRole.PROVIDER || type !== LegalDocumentType.SAFETY_CHARTER);
  }

  async pending(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user) throw new NotFoundException('Utilisateur introuvable.');
    const types = this.requiredTypes(user.role);
    const documents = (await this.current()).filter(d => types.includes(d.type));
    const accepted = await this.prisma.legalAcceptance.findMany({ where: { userId }, select: { documentId: true } });
    const ids = new Set(accepted.map(a => a.documentId));
    return { ready: documents.length === types.length, documents: documents.filter(d => !ids.has(d.id)) };
  }

  async myAcceptances(userId: string) {
    return this.prisma.legalAcceptance.findMany({ where: { userId }, include: { document: { select: { id: true, type: true, version: true, title: true } } }, orderBy: { acceptedAt: 'desc' } });
  }

  async accept(userId: string, documentIds: string[]) {
    return this.transaction(async tx => {
      const user = await tx.user.findUnique({ where: { id: userId }, select: { role: true } });
      if (!user) throw new NotFoundException('Utilisateur introuvable.');
      const types = this.requiredTypes(user.role);
      const current = await tx.legalPublication.findMany({ where: { type: { in: types } }, select: { documentId: true } });
      if (current.length !== types.length) throw new ConflictException('Documents juridiques non disponibles.');
      const ids = new Set(current.map(d => d.documentId));
      if (!documentIds.length || documentIds.some(id => !ids.has(id))) throw new ConflictException('Les documents ont changé. Veuillez les consulter à nouveau.');
      await tx.legalAcceptance.createMany({ data: documentIds.map(documentId => ({ userId, documentId })), skipDuplicates: true });
      return { message: 'Acceptations enregistrées.' };
    });
  }

  async list(adminId: string) {
    await this.admin(adminId);
    return this.prisma.legalDocument.findMany({ orderBy: [{ type: 'asc' }, { createdAt: 'desc' }], include: { publication: true, _count: { select: { acceptances: true, guestAcceptances: true } } } });
  }

  async create(adminId: string, dto: CreateLegalDocumentDto) {
    await this.admin(adminId);
    const { type, title, version, content } = dto;
    if (![title, version, content].every(v => v.trim())) throw new BadRequestException('Champs obligatoires.');
    try { return await this.transaction(async tx => { const actor = await requireAdminPermission(tx, adminId, 'legal.create'); const doc = await tx.legalDocument.create({ data: { type, title: title.trim(), version: version.trim(), content: content.trim(), createdById: adminId } }); await auditMutation(tx, actor, 'LEGAL_CREATE', 'LegalDocument', doc.id, {}, snapshot(doc)); return doc; }); }
    catch (e) { if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new ConflictException('Cette version existe déjà.'); throw e; }
  }

  async update(adminId: string, id: string, dto: UpdateLegalDocumentDto) {
    await this.admin(adminId);
    const data: Prisma.LegalDocumentUpdateManyMutationInput = {};
    if (dto.title !== undefined) { if (!dto.title?.trim()) throw new BadRequestException('Titre obligatoire.'); data.title = dto.title.trim(); }
    if (dto.content !== undefined) { if (!dto.content?.trim()) throw new BadRequestException('Contenu obligatoire.'); data.content = dto.content.trim(); }
    return this.transaction(async tx => {
      const actor = await requireAdminPermission(tx, adminId, 'legal.update');
      const before = await tx.legalDocument.findUnique({where:{id}});
      const result = await tx.legalDocument.updateMany({ where: { id, status: LegalDocumentStatus.DRAFT }, data });
      if (!result.count) throw new ConflictException('Seul un brouillon existant peut être modifié.');
      const after = await tx.legalDocument.findUniqueOrThrow({ where: { id } });
      await auditMutation(tx, actor, 'LEGAL_UPDATE', 'LegalDocument', id, snapshot(before), snapshot(after));
      return after;
    });
  }

  async publish(adminId: string, id: string) {
    await this.admin(adminId);
    return this.transaction(async tx => {
      const actor = await requireAdminPermission(tx, adminId, 'legal.publish');
      const d = await tx.legalDocument.findUnique({ where: { id } });
      if (!d) throw new NotFoundException('Document introuvable.');
      if (d.status !== LegalDocumentStatus.DRAFT) throw new ConflictException('Seul un brouillon peut être publié.');
      const now = new Date();
      await tx.legalDocument.updateMany({ where: { type: d.type, status: LegalDocumentStatus.PUBLISHED }, data: { status: LegalDocumentStatus.ARCHIVED } });
      await tx.legalDocument.update({ where: { id }, data: { status: LegalDocumentStatus.PUBLISHED, publishedAt: now } });
      const before = await tx.legalPublication.findUnique({where:{type:d.type}});
      const after = await tx.legalPublication.upsert({ where: { type: d.type }, create: { type: d.type, documentId: id, publishedById: adminId, effectiveAt: now }, update: { documentId: id, publishedById: adminId, effectiveAt: now }, include: { document: true } });
      await auditMutation(tx, actor, 'LEGAL_PUBLISH', 'LegalDocument', id, snapshot(before), snapshot({documentId:after.documentId,effectiveAt:after.effectiveAt}));
      return after;
    });
  }

  async acceptances(adminId: string, id: string) {
    await this.admin(adminId);
    const d = await this.prisma.legalDocument.findUnique({ where: { id }, select: { id: true, type: true, version: true, _count: { select: { acceptances: true, guestAcceptances: true } } } });
    if (!d) throw new NotFoundException('Document introuvable.');
    const users = await this.prisma.legalAcceptance.findMany({ where: { documentId: id }, select: { acceptedAt: true, user: { select: { id: true, fullName: true } } }, orderBy: { acceptedAt: 'desc' }, take: 100 });
    return { document: d, users, limit: 100 };
  }
}
