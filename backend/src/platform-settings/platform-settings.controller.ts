import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PermissionsGuard, RequirePermissions } from '../admin-security/permissions.guard';
import { PlatformSettingsService } from './platform-settings.service';
import { UpdatePlatformSettingsDto } from './dto/update-platform-settings.dto';
@Controller('platform-settings')
export class PlatformSettingsController {
 constructor(private readonly settingsService: PlatformSettingsService) {}
 @Get() getPublicSettings(){return this.settingsService.getPublicSettings();}
 @Get('admin') @UseGuards(JwtAuthGuard,PermissionsGuard) @RequirePermissions('finances.read')
 getAdminSettings(){return this.settingsService.getPublicSettings();}
 @Patch('admin') @UseGuards(JwtAuthGuard,PermissionsGuard) @RequirePermissions('finances.manage')
 updateSettings(@Req() req:{user:{id:string}},@Body() dto:UpdatePlatformSettingsDto){return this.settingsService.updateSettings(dto,req.user.id);}
}
