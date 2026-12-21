import { BadRequestException, Controller, DefaultValuePipe, Delete, Get, Param, ParseIntPipe, Query, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { PermissionsGuard, RequirePermissions } from "../admin-security/permissions.guard";
import { AdminMissionPhotosService } from "./admin-mission-photos.service";

@Controller("admin/missions/photos")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
export class AdminMissionPhotosController {
  constructor(private readonly service: AdminMissionPhotosService) {}

  @Get()
  @RequirePermissions("missions.photos.read")
  list(@Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number) {
    if (page < 1 || page > 100000) throw new BadRequestException("Page invalide.");
    return this.service.list(page);
  }

  @Delete(":id")
  @RequirePermissions("missions.photos.remove")
  remove(@Req() req: { user: { id: string } }, @Param("id") id: string, @Query("version") version: string) {
    if (typeof version !== "string" || !/^[a-f0-9-]{36}$/i.test(version)) throw new BadRequestException("Version photo invalide.");
    return this.service.remove(req.user.id, id, version);
  }
}
