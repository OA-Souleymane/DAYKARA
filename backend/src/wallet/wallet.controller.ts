
import {
  Controller,
  Get,
  ParseIntPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';

import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

import { WalletService } from './wallet.service';

import { WalletPaginationDto } from './dto/wallet-pagination.dto';

type AuthenticatedRequest = {
  user: {
    id: string;
  };
};

@Controller('wallet')
@UseGuards(JwtAuthGuard)
export class WalletController {
  constructor(
    private readonly walletService: WalletService,
  ) {}

  // =====================================================
  // MON PORTEFEUILLE
  // GET /wallet/me
  // =====================================================

  @Get('me')
  async getMyWallet(
    @Req() req: AuthenticatedRequest,
  ) {
    return this.walletService.getMyWallet(
      req.user.id,
    );
  }

  // =====================================================
  // MES TRANSACTIONS
  // GET /wallet/me/transactions
  // =====================================================

  @Get('me/transactions')
  async getMyTransactions(
    @Req() req: AuthenticatedRequest,

    @Query() query: WalletPaginationDto,
  ) {
    return this.walletService.getMyTransactions(
      req.user.id,
      query.page,
      query.limit,
    );
  }

  // =====================================================
  // MES RECHARGEMENTS
  // GET /wallet/me/recharges
  // =====================================================

  @Get('me/recharges')
  async getMyRecharges(
    @Req() req: AuthenticatedRequest,

    @Query() query: WalletPaginationDto,
  ) {
    return this.walletService.getMyRecharges(
      req.user.id,
      query.page,
      query.limit,
    );
  }

  // =====================================================
  // SIMULATION D'UNE MISSION
  // GET /wallet/me/eligibility?serviceAmount=5000
  // =====================================================

  @Get('me/eligibility')
  async checkMissionEligibility(
    @Req() req: AuthenticatedRequest,

    @Query('serviceAmount', ParseIntPipe)
    serviceAmount: number,
  ) {
    return this.walletService.checkMissionEligibility(
      req.user.id,
      serviceAmount,
    );
  }
}
