import { Body, Controller, Get, Patch, Post, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { IsBoolean, IsEmail, IsInt, IsOptional, IsString, MaxLength, Min, Max } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { MailService } from './mail.service';
class ConfigDto { @IsBoolean() enabled:boolean; @IsString() @MaxLength(253) host:string; @IsInt() @Min(1) @Max(65535) port:number; @IsBoolean() secure:boolean; @IsString() @MaxLength(254) user:string; @IsEmail() from:string; @IsOptional() @IsString() @MaxLength(512) password?:string; }
class TestDto { @IsEmail() email:string; }
@Controller('admin/mail') @UseGuards(JwtAuthGuard,RolesGuard) @Roles('ADMIN')
export class MailController { constructor(private readonly mail:MailService,private readonly db:PrismaService){} private async check(req:{user:{id:string}}){if(!await this.db.adminUserRole.findFirst({where:{userId:req.user.id,role:{code:'SUPER_ADMIN',isActive:true}}}))throw new ForbiddenException();}
 @Get() async get(@Req() r:{user:{id:string}}){await this.check(r);return this.mail.config();}
 @Patch() async save(@Req() r:{user:{id:string}},@Body() v:ConfigDto){await this.check(r);return this.mail.save(r.user.id,v);}
 @Post('test') async test(@Req() r:{user:{id:string}},@Body() v:TestDto){await this.check(r);await this.mail.send(v.email,'TEST',undefined,true);return {success:true};}
 @Get('logs') async logs(@Req() r:{user:{id:string}}){await this.check(r);return this.mail.logs();}
}
