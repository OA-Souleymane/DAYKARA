import { CanActivate, ExecutionContext, ForbiddenException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { LegalDocumentType, UserRole } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class LegalDocumentsGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<{ user?: { id?: string } }>();
    const userId = request.user?.id;
    if (!userId) throw new UnauthorizedException();

    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { role: true } });
    if (!user) throw new UnauthorizedException();
    if (user.role === UserRole.ADMIN) return true;

    const types = Object.values(LegalDocumentType).filter(type =>
      user.role === UserRole.PROVIDER || type !== LegalDocumentType.SAFETY_CHARTER);
    const publications = await this.prisma.legalPublication.findMany({
      where: { type: { in: types } },
      select: { documentId: true, type: true, document: { select: { acceptances: { where: { userId }, select: { id: true }, take: 1 } } } },
    });
    if (publications.length !== types.length) {
      throw new ServiceUnavailableException({ statusCode: 503, code: 'LEGAL_DOCUMENTS_NOT_READY', message: 'Les documents juridiques ne sont pas encore disponibles.' });
    }
    const missing = publications.filter(p => p.document.acceptances.length === 0);
    if (missing.length) {
      throw new ForbiddenException({ statusCode: 403, code: 'LEGAL_ACCEPTANCE_REQUIRED', message: 'Veuillez accepter les documents juridiques en vigueur.', documentIds: missing.map(p => p.documentId) });
    }
    return true;
  }
}
