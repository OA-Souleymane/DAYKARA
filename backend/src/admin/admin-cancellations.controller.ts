import { PermissionsGuard, RequirePermissions } from "../admin-security/permissions.guard";
import {
  Controller,
  Get,
  Req,
  UseGuards,
} from "@nestjs/common";

import { AuthGuard } from "@nestjs/passport";

import {
  AdminCancellationsService,
} from "./admin-cancellations.service";

type AuthenticatedRequest = {
  user: {
    id: string;
    email: string;
    role: string;
  };
};

@Controller("admin/cancellations")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
export class AdminCancellationsController {
  constructor(
    private readonly adminCancellationsService:
      AdminCancellationsService,
  ) {}

  @Get()
  @RequirePermissions("cancellations.read")
  findAll(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminCancellationsService.findAll(
      request.user.id,
    );
  }
}