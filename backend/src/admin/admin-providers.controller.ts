import { PermissionsGuard, RequirePermissions } from "../admin-security/permissions.guard";
import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Req,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";

import { AdminProvidersService } from "./admin-providers.service";
import { GrantProviderGemsDto } from "./dto/grant-provider-gems.dto";

type AuthenticatedRequest = {
  user: {
    id: string;
    email: string;
    role: string;
  };
};

@Controller("admin/providers")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
export class AdminProvidersController {
  constructor(
    private readonly adminProvidersService: AdminProvidersService,
  ) {}

  /*
   * ============================================================
   * LISTE DES PRESTATAIRES EN ATTENTE
   * ============================================================
   */

  @Get("pending")
  @RequirePermissions("providers.read", "wallets.read")
  getPendingProviders(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminProvidersService.getPendingProviders(
      request.user.id,
    );
  }

  /*
   * ============================================================
   * LISTE DE TOUS LES PRESTATAIRES
   * ============================================================
   */

  @Get()
  @RequirePermissions("providers.read", "wallets.read")
  getAllProviders(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminProvidersService.getAllProviders(
      request.user.id,
    );
  }

  /*
   * ============================================================
   * DÉTAIL D'UN PRESTATAIRE
   * ============================================================
   */

  // Route statique avant :id ; ne change pas les réponses des routes existantes.
  @Get("accounts")
  @RequirePermissions("providers.read")
  getProviderAccounts(@Req() request: AuthenticatedRequest) {
    return this.adminProvidersService.getProviderAccounts(request.user.id);
  }

  @Get(":id")
  @RequirePermissions("providers.read", "wallets.read")
  getProvider(
    @Req() request: AuthenticatedRequest,
    @Param("id") providerId: string,
  ) {
    return this.adminProvidersService.getProvider(
      request.user.id,
      providerId,
    );
  }

  /*
   * ============================================================
   * VALIDER UN PRESTATAIRE
   * ============================================================
   */

  @Patch(":id/approve")
  @RequirePermissions("providers.verify", "wallets.read")
  approveProvider(
    @Req() request: AuthenticatedRequest,
    @Param("id") providerId: string,
  ) {
    return this.adminProvidersService.approveProvider(
      request.user.id,
      providerId,
    );
  }

  /*
   * ============================================================
   * REFUSER UN PRESTATAIRE
   * ============================================================
   */

  @Patch(":id/reject")
  @RequirePermissions("providers.verify", "wallets.read")
  rejectProvider(
    @Req() request: AuthenticatedRequest,
    @Param("id") providerId: string,
    @Body()
    body: {
      reason: string;
    },
  ) {
    return this.adminProvidersService.rejectProvider(
      request.user.id,
      providerId,
      body.reason,
    );
  }

  /*
   * ============================================================
   * OFFRIR DES GEMS À UN PRESTATAIRE
   * ============================================================
   *
   * PATCH /admin/providers/:id/gems/grant
   *
   * Exemple :
   * {
   *   "amount": 5,
   *   "reason": "Bonus exceptionnel"
   * }
   */

  @Patch(":id/gems/grant")
  @RequirePermissions("legacy.gems")
  grantGems(
    @Req() request: AuthenticatedRequest,
    @Param("id") providerId: string,
    @Body() dto: GrantProviderGemsDto,
  ) {
    return this.adminProvidersService.grantGems(
      request.user.id,
      providerId,
      dto.amount,
      dto.reason,
    );
  }
  @Patch(":id/hide")
  @RequirePermissions("providers.hide")
  hide(@Req() req: AuthenticatedRequest, @Param("id") id: string, @Body("reason") reason: string) {
    return this.adminProvidersService.setVisibility(req.user.id, id, true, reason);
  }
  @Patch(":id/unhide")
  @RequirePermissions("providers.unhide")
  unhide(@Req() req: AuthenticatedRequest, @Param("id") id: string, @Body("reason") reason: string) {
    return this.adminProvidersService.setVisibility(req.user.id, id, false, reason);
  }
  @Get(":id/visibility-history")
  @RequirePermissions("providers.read")
  history(@Req() req: AuthenticatedRequest, @Param("id") id: string) {
    return this.adminProvidersService.visibilityHistory(req.user.id, id);
  }
}