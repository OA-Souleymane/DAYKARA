import { PermissionsGuard, RequirePermissions } from "../admin-security/permissions.guard";
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  UseGuards,
} from "@nestjs/common";
import { UserRole } from "@prisma/client";

import { Roles } from "../auth/decorators/roles.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { AdminUsersService } from "./admin-users.service";
import { CreateAdministratorDto } from "./dto/create-administrator.dto";

@Controller("admin")
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles(UserRole.ADMIN)
export class AdminUsersController {
  constructor(private readonly adminUsersService: AdminUsersService) {}

  @Get("clients")
  @RequirePermissions("clients.read")
  getClients() {
    return this.adminUsersService.getClients();
  }

  @Get("clients/:id")
  @RequirePermissions("clients.read")
  getClient(@Param("id", new ParseUUIDPipe()) id: string) {
    return this.adminUsersService.getClient(id);
  }

  @Get("administrators")
  @RequirePermissions("admins.read")
  getAdministrators() {
    return this.adminUsersService.getAdministrators();
  }

  @Post("administrators")
  @RequirePermissions("admins.create")
  createAdministrator(@Body() dto: CreateAdministratorDto) {
    return this.adminUsersService.createAdministrator(dto);
  }
}