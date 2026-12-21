import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { LegalDocumentsGuard } from './legal-documents.guard';
import { LegalDocumentsService } from './legal-documents.service';
import { LegalDocumentsController } from './legal-documents.controller';
import { AdminLegalDocumentsController } from './admin-legal-documents.controller';
@Module({ imports: [PrismaModule], controllers: [LegalDocumentsController, AdminLegalDocumentsController], providers: [LegalDocumentsService, LegalDocumentsGuard], exports: [LegalDocumentsService, LegalDocumentsGuard] })
export class LegalDocumentsModule {}
