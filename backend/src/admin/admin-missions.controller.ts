import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { PermissionsGuard, RequirePermissions } from "../admin-security/permissions.guard";
import { AdminMissionsService } from "./admin-missions.service";
import { AdminMissionsQueryDto } from "./dto/admin-missions-query.dto";

@Controller("admin/missions")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
@RequirePermissions("missions.read")
export class AdminMissionsController {
  constructor(private readonly service: AdminMissionsService) {}

  @Get()
  list(@Query() query: AdminMissionsQueryDto) {
    return this.service.list(query);
  }

  // Chemin distinct de /admin/missions/photos.
  @Get("details/:id")
  detail(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.service.detail(id);
  }
}
