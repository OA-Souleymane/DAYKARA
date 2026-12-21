import { PermissionsGuard, RequirePermissions } from '../admin-security/permissions.guard';
import { Body, Controller, Get, Param, Patch, Post, Req, UseGuards, ValidationPipe } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { LegalDocumentsService } from './legal-documents.service';
import { CreateLegalDocumentDto, UpdateLegalDocumentDto } from './dto/legal-documents.dto';
type AuthRequest = { user: { id: string } };
@Controller('admin/legal-documents')
@UseGuards(AuthGuard('jwt'), PermissionsGuard)
export class AdminLegalDocumentsController {
  constructor(private readonly service: LegalDocumentsService) {}
  @RequirePermissions('legal.read')
 @Get() list(@Req() req: AuthRequest) { return this.service.list(req.user.id); }
  @RequirePermissions('legal.create')
 @Post() create(@Req() req: AuthRequest, @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })) dto: CreateLegalDocumentDto) { return this.service.create(req.user.id, dto); }
  @RequirePermissions('legal.update')
 @Patch(':id') update(@Req() req: AuthRequest, @Param('id') id: string, @Body(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true })) dto: UpdateLegalDocumentDto) { return this.service.update(req.user.id, id, dto); }
  @RequirePermissions('legal.publish')
 @Patch(':id/publish') publish(@Req() req: AuthRequest, @Param('id') id: string) { return this.service.publish(req.user.id, id); }
  @RequirePermissions('legal.acceptances.read')
 @Get(':id/acceptances') acceptances(@Req() req: AuthRequest, @Param('id') id: string) { return this.service.acceptances(req.user.id, id); }
}
