import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Req, UseGuards } from '@nestjs/common';
import { IsBoolean, IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { RequirePermissions } from '../admin-security/permissions.guard';
import { PaySiraService } from './paysira.service';
class ConfigureDto { @IsString() @MaxLength(512) apiKey: string; @IsBoolean() enabled: boolean; }
class StartDto { @IsUUID('4') requestId: string; @IsInt() @Min(1000) @Max(100000) amount: number; @IsIn(['Orange Money','Moov Money']) operator: string; @IsOptional() @IsString() @MaxLength(20) phone?: string; }
type Request = {user:{id:string}};
@Controller('admin/payment-methods/paysira')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('ADMIN')
export class PaySiraAdminController {
  constructor(private readonly service: PaySiraService) {}
  @Get() @RequirePermissions('payment_methods.read') get() {return this.service.config();}
  @Patch() @RequirePermissions('payment_methods.manage') set(@Req() req:Request,@Body() dto:ConfigureDto) {return this.service.configure(req.user.id,dto.apiKey,dto.enabled);}
}
@Controller('wallet/me/paysira')
@UseGuards(JwtAuthGuard,RolesGuard)
@Roles('PROVIDER')
export class PaySiraController {
  constructor(private readonly service:PaySiraService) {}
  @Post('recharges') start(@Req() req:Request,@Body() dto:StartDto) {return this.service.start(req.user.id,dto.requestId,dto.amount,dto.operator,dto.phone);}
  @Get('recharges/:id') status(@Req() req:Request,@Param('id',ParseUUIDPipe) id:string) {return this.service.status(req.user.id,id);}
}
