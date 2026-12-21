import { PermissionsGuard, RequirePermissions } from "../admin-security/permissions.guard";
import {
  Controller,
  Get,
  UseGuards,
} from "@nestjs/common";
import { UserRole } from "@prisma/client";

import { Roles } from "../auth/decorators/roles.decorator";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { RolesGuard } from "../auth/guards/roles.guard";
import { AdminDashboardService } from "./admin-dashboard.service";

@Controller("admin/dashboard")
@UseGuards(JwtAuthGuard, RolesGuard, PermissionsGuard)
@Roles(UserRole.ADMIN)
export class AdminDashboardController {
  constructor(
    private readonly adminDashboardService:
      AdminDashboardService,
  ) {}

  @Get()
  @RequirePermissions("dashboard.read")
  getDashboard() {
    return this.adminDashboardService.getStatistics();
  }
}