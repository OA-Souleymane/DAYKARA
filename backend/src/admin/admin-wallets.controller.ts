import { PermissionsGuard, RequirePermissions } from "../admin-security/permissions.guard";
import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  ParseUUIDPipe,
  ParseIntPipe,
  DefaultValuePipe,
} from "@nestjs/common";

import { AuthGuard } from "@nestjs/passport";

import { AdminWalletsService } from "./admin-wallets.service";

import { AdjustWalletDto } from "./dto/adjust-wallet.dto";

import { WalletTransactionsQueryDto } from "./dto/wallet-transactions-query.dto";

// =====================================================
// TYPES
// =====================================================

type AuthenticatedRequest = {
  user: {
    id: string;
    email: string;
    role: string;
  };
};

// =====================================================
// CONTROLLER
// =====================================================

@Controller("admin/wallets")
@UseGuards(AuthGuard("jwt"), PermissionsGuard)
export class AdminWalletsController {
  constructor(
    private readonly adminWalletsService:
      AdminWalletsService,
  ) {}

  // ===================================================
  // TABLEAU DE BORD FINANCIER
  // ===================================================

  @Get("dashboard")
  @RequirePermissions("wallets.read")
  getDashboard(
    @Req() request: AuthenticatedRequest,
  ) {
    return this.adminWalletsService.getDashboard(
      request.user.id,
    );
  }

  // ===================================================
  // HISTORIQUE GLOBAL DES TRANSACTIONS
  // ===================================================

  @Get("transactions")
  @RequirePermissions("wallets.read")
  getGlobalTransactions(
    @Req() request: AuthenticatedRequest,

    @Query()
    query: WalletTransactionsQueryDto,
  ) {
    return this.adminWalletsService.getGlobalTransactions(
      request.user.id,
      query,
    );
  }

  // ===================================================
  // LISTE DES PORTEFEUILLES
  // ===================================================

  @Get("admin-credit-beneficiaries")
  @RequirePermissions("wallets.read")
  getAdminCreditBeneficiaries(
    @Req() request: AuthenticatedRequest,
    @Query("page", new DefaultValuePipe(1), ParseIntPipe) page: number,
    @Query("limit", new DefaultValuePipe(10), ParseIntPipe) limit: number,
  ) {
    return this.adminWalletsService.getAdminCreditBeneficiaries(request.user.id, page, limit);
  }

  @Get()
  @RequirePermissions("wallets.read")
  findAll(
    @Req() request: AuthenticatedRequest,

    @Query(
      "page",
      new DefaultValuePipe(1),
      ParseIntPipe,
    )
    page: number,

    @Query(
      "limit",
      new DefaultValuePipe(20),
      ParseIntPipe,
    )
    limit: number,

    @Query("q")
    q?: string,
  ) {
    return this.adminWalletsService.findAll(
      request.user.id,
      page,
      limit,
      q,
    );
  }

  // ===================================================
  // TRANSACTIONS D'UN PRESTATAIRE
  // ===================================================

  @Get(":providerId/transactions")
  @RequirePermissions("wallets.read")
  getTransactions(
    @Req() request: AuthenticatedRequest,

    @Param("providerId", ParseUUIDPipe)
    providerId: string,

    @Query(
      "page",
      new DefaultValuePipe(1),
      ParseIntPipe,
    )
    page: number,

    @Query(
      "limit",
      new DefaultValuePipe(20),
      ParseIntPipe,
    )
    limit: number,
  ) {
    return this.adminWalletsService.getTransactions(
      request.user.id,
      providerId,
      page,
      limit,
    );
  }

  // ===================================================
  // HISTORIQUE DES RECHARGEMENTS
  // ===================================================

  @Get(":providerId/recharges")
  @RequirePermissions("wallets.read")
  getRecharges(
    @Req() request: AuthenticatedRequest,

    @Param("providerId", ParseUUIDPipe)
    providerId: string,

    @Query(
      "page",
      new DefaultValuePipe(1),
      ParseIntPipe,
    )
    page: number,

    @Query(
      "limit",
      new DefaultValuePipe(20),
      ParseIntPipe,
    )
    limit: number,
  ) {
    return this.adminWalletsService.getRecharges(
      request.user.id,
      providerId,
      page,
      limit,
    );
  }

  // ===================================================
  // CRÉDIT ADMINISTRATIF
  // ===================================================

  @Post(":providerId/credit")
  @RequirePermissions("wallets.credit")
  credit(
    @Req() request: AuthenticatedRequest,

    @Param("providerId", ParseUUIDPipe)
    providerId: string,

    @Body()
    dto: AdjustWalletDto,
  ) {
    return this.adminWalletsService.credit(
      request.user.id,
      providerId,
      dto,
    );
  }

  // ===================================================
  // DÉBIT ADMINISTRATIF
  // ===================================================

  @Post(":providerId/debit")
  @RequirePermissions("wallets.debit")
  debit(
    @Req() request: AuthenticatedRequest,

    @Param("providerId", ParseUUIDPipe)
    providerId: string,

    @Body()
    dto: AdjustWalletDto,
  ) {
    return this.adminWalletsService.debit(
      request.user.id,
      providerId,
      dto,
    );
  }

  // ===================================================
  // DÉTAIL DU PORTEFEUILLE
  // ===================================================

  @Get(":providerId")
  @RequirePermissions("wallets.read")
  findOne(
    @Req() request: AuthenticatedRequest,

    @Param("providerId", ParseUUIDPipe)
    providerId: string,
  ) {
    return this.adminWalletsService.findOne(
      request.user.id,
      providerId,
    );
  }
}