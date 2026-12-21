import { Body, Controller, Get, Param, ParseEnumPipe, Post, Req, UseGuards, ValidationPipe } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LegalDocumentType } from '@prisma/client';
import { LegalDocumentsService } from './legal-documents.service';
import { AcceptLegalDocumentsDto } from './dto/legal-documents.dto';
type AuthRequest = { user: { id: string } };
@Controller('legal-documents')
export class LegalDocumentsController {
  constructor(private readonly service: LegalDocumentsService) {}
  @Get() current() { return this.service.current(); }
  @Get('current/:type') currentByType(@Param('type', new ParseEnumPipe(LegalDocumentType)) type: LegalDocumentType) { return this.service.currentByType(type); }
  @Get('pending') @UseGuards(AuthGuard('jwt')) pending(@Req() req: AuthRequest) { return this.service.pending(req.user.id); }
  @Get('my-acceptances') @UseGuards(AuthGuard('jwt')) history(@Req() req: AuthRequest) { return this.service.myAcceptances(req.user.id); }
  @Post('accept') @UseGuards(AuthGuard('jwt')) accept(@Req() req: AuthRequest, @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })) dto: AcceptLegalDocumentsDto) { return this.service.accept(req.user.id, dto.documentIds); }
}
