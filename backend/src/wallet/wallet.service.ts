
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service';

import { PlatformSettingsService } from '../platform-settings/platform-settings.service';

@Injectable()
export class WalletService {
  constructor(
    private readonly prisma: PrismaService,

    private readonly settingsService:
      PlatformSettingsService,
  ) {}

  // =====================================================
  // RECUPERATION DU PRESTATAIRE
  // =====================================================

  async getProviderByUserId(userId: string) {
    const provider =
      await this.prisma.providerProfile.findUnique({
        where: {
          userId,
        },

        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
              role: true,
            },
          },
        },
      });

    if (!provider) {
      throw new NotFoundException(
        'Profil prestataire introuvable.',
      );
    }

    if (provider.user.role !== 'PROVIDER') {
      throw new ForbiddenException(
        'Cette fonctionnalité est réservée aux prestataires.',
      );
    }

    return provider;
  }

  // =====================================================
  // CREATION AUTOMATIQUE DU PORTEFEUILLE
  // =====================================================

  async getOrCreateWallet(providerId: string) {
    return this.prisma.providerWallet.upsert({
      where: {
        providerId,
      },

      update: {},

      create: {
        providerId,
        balance: 0,
        reservedBalance: 0,
        currency: 'XOF',
      },
    });
  }

  // =====================================================
  // CALCUL DU SOLDE DISPONIBLE
  // =====================================================

  getAvailableBalance(
    balance: number,
    reservedBalance: number,
  ): number {
    if (
      !Number.isInteger(balance) ||
      !Number.isInteger(reservedBalance) ||
      balance < 0 ||
      reservedBalance < 0 ||
      reservedBalance > balance
    ) {
      throw new InternalServerErrorException(
        'Une incohérence a été détectée dans le portefeuille.',
      );
    }

    return balance - reservedBalance;
  }

  // =====================================================
  // VERIFICATION DE LA VALIDATION
  // =====================================================

  private isApprovedProvider(provider: {
    isVerified: boolean;
    verificationStatus: string;
  }): boolean {
    return (
      provider.isVerified &&
      provider.verificationStatus === 'APPROVED'
    );
  }

  // =====================================================
  // PORTEFEUILLE DU PRESTATAIRE CONNECTE
  // =====================================================

  async getMyWallet(userId: string) {
    const provider =
      await this.getProviderByUserId(userId);

    const [wallet, settings, activeWork] =
      await Promise.all([
        this.getOrCreateWallet(provider.id),

        this.settingsService.getSettings(),

        this.prisma.providerActiveWork.findUnique({
          where: {
            providerId: provider.id,
          },
        }),
      ]);

    const availableBalance =
      this.getAvailableBalance(
        wallet.balance,
        wallet.reservedBalance,
      );

    const isApproved =
      this.isApprovedProvider(provider);

    const minimumWalletBalance =
      settings.minimumWalletBalance;

    const hasMinimumBalance =
      availableBalance >= minimumWalletBalance;

    const freeTrialEnabled =
      settings.freeTrialMaxCommission > 0;

    const freeTrialAvailable =
      freeTrialEnabled &&
      provider.freeTrialUsedAt === null;

    const freeTrialReserved =
      freeTrialAvailable &&
      activeWork !== null;

    const hasActiveWork =
      activeWork !== null;

    return {
      id: wallet.id,

      providerId: provider.id,

      providerName: provider.user.fullName,

      currency: wallet.currency,

      balance: wallet.balance,

      reservedBalance:
        wallet.reservedBalance,

      availableBalance,

      minimumWalletBalance,

      hasMinimumBalance,

      missingMinimumAmount: Math.max(
        0,
        minimumWalletBalance -
          availableBalance,
      ),

      commissionRate:
        settings.commissionRateBps / 100,

      verificationStatus:
        provider.verificationStatus,

      isApproved,
      isHidden: provider.isHidden,
      hiddenReason: provider.hiddenReason,
      hiddenAt: provider.hiddenAt,

      freeTrial: {
        enabled: freeTrialEnabled,

        available: freeTrialAvailable,

        temporarilyUnavailable:
          freeTrialReserved,

        used:
          provider.freeTrialUsedAt !== null,

        usedAt:
          provider.freeTrialUsedAt,

        maximumCommission:
          settings.freeTrialMaxCommission,
      },

      hasActiveWork,

      activeWork: activeWork
        ? {
            missionId:
              activeWork.missionId,

            contactRequestId:
              activeWork.contactRequestId,

            startedAt:
              activeWork.createdAt,
          }
        : null,

      canAcceptRegularMission:
        isApproved &&
        !provider.isHidden &&
        hasMinimumBalance &&
        !hasActiveWork,

      canAcceptFreeTrialMission:
        isApproved &&
        !provider.isHidden &&
        freeTrialAvailable &&
        !hasActiveWork,

      createdAt: wallet.createdAt,

      updatedAt: wallet.updatedAt,
    };
  }

  // =====================================================
  // HISTORIQUE DES TRANSACTIONS
  // =====================================================

  async getMyTransactions(
    userId: string,
    page: number = 1,
    limit: number = 20,
  ) {
    const provider =
      await this.getProviderByUserId(userId);

    const wallet =
      await this.getOrCreateWallet(provider.id);

    const safePage = Math.max(
      1,
      Math.min(100000, Math.trunc(page)),
    );

    const safeLimit = Math.max(
      1,
      Math.min(100, Math.trunc(limit)),
    );

    const skip =
      (safePage - 1) * safeLimit;

    const where = {
      walletId: wallet.id,
    };

    const [transactions, total] =
      await this.prisma.$transaction([
        this.prisma.walletTransaction.findMany({
          where,

          skip,

          take: safeLimit,

          orderBy: [
            {
              createdAt: 'desc',
            },
            {
              id: 'desc',
            },
          ],

          select: {
            id: true,

            type: true,

            amount: true,

            balanceBefore: true,

            balanceAfter: true,

            description: true,

            missionId: true,

            contactRequestId: true,

            rechargeId: true,

            createdAt: true,
          },
        }),

        this.prisma.walletTransaction.count({
          where,
        }),
      ]);

    const totalPages =
      Math.ceil(total / safeLimit);

    return {
      transactions: transactions.map(
        (transaction) => ({
          ...transaction,

          direction:
            transaction.amount >= 0
              ? 'CREDIT'
              : 'DEBIT',

          currency: wallet.currency,
        }),
      ),

      meta: {
        total,

        page: safePage,

        limit: safeLimit,

        totalPages,

        hasNextPage:
          safePage < totalPages,

        hasPreviousPage:
          safePage > 1,
      },
    };
  }

  // =====================================================
  // HISTORIQUE DES RECHARGEMENTS
  // =====================================================

  async getMyRecharges(
    userId: string,
    page: number = 1,
    limit: number = 20,
  ) {
    const provider =
      await this.getProviderByUserId(userId);

    const wallet =
      await this.getOrCreateWallet(provider.id);

    const safePage = Math.max(
      1,
      Math.min(100000, Math.trunc(page)),
    );

    const safeLimit = Math.max(
      1,
      Math.min(100, Math.trunc(limit)),
    );

    const where = {
      walletId: wallet.id,
    };

    const [recharges, total] =
      await this.prisma.$transaction([
        this.prisma.walletRecharge.findMany({
          where,

          skip:
            (safePage - 1) * safeLimit,

          take: safeLimit,

          orderBy: [
            {
              createdAt: 'desc',
            },
            {
              id: 'desc',
            },
          ],

          select: {
            id: true,

            amount: true,

            currency: true,

            operator: true,

            reference: true,

            status: true,

            paidAt: true,

            createdAt: true,

            updatedAt: true,
          },
        }),

        this.prisma.walletRecharge.count({
          where,
        }),
      ]);

    const totalPages =
      Math.ceil(total / safeLimit);

    return {
      recharges,

      meta: {
        total,

        page: safePage,

        limit: safeLimit,

        totalPages,

        hasNextPage:
          safePage < totalPages,

        hasPreviousPage:
          safePage > 1,
      },
    };
  }

  // =====================================================
  // SIMULATION DE L'ACCEPTATION D'UNE MISSION
  // =====================================================

  async checkMissionEligibility(
    userId: string,
    serviceAmount: number,
  ) {
    if (
      !Number.isSafeInteger(serviceAmount) ||
      serviceAmount <= 0 ||
      serviceAmount > 2147483647
    ) {
      throw new BadRequestException(
        'Le montant de la prestation est invalide.',
      );
    }

    const provider =
      await this.getProviderByUserId(userId);

    const [wallet, pricing, activeWork] =
      await Promise.all([
        this.getOrCreateWallet(provider.id),

        this.settingsService.calculateMissionPricing(
          serviceAmount,
          provider.freeTrialUsedAt,
        ),

        this.prisma.providerActiveWork.findUnique({
          where: {
            providerId: provider.id,
          },
        }),
      ]);

    const availableBalance =
      this.getAvailableBalance(
        wallet.balance,
        wallet.reservedBalance,
      );

    const isApproved =
      this.isApprovedProvider(provider);

    const hasActiveWork =
      activeWork !== null;

    // Pour une mission ordinaire :
    // solde >= minimum configuré
    // ET solde strictement supérieur à la commission.

    const requiredBalance =
      pricing.usesFreeTrial
        ? 0
        : Math.max(
            pricing.minimumWalletBalance,
            pricing.commissionAmount + 1,
          );

    const missingAmount = Math.max(
      0,
      requiredBalance - availableBalance,
    );

    const hasSufficientBalance =
      availableBalance >= requiredBalance;

    const reasons: string[] = [];
    if (provider.isHidden) reasons.push("Votre profil est masqué.");

    if (!isApproved) {
      reasons.push(
        'Votre profil doit être validé par un administrateur.',
      );
    }

    if (hasActiveWork) {
      reasons.push(
        'Vous devez terminer votre prestation en cours avant d’en accepter une autre.',
      );
    }

    if (!hasSufficientBalance) {
      reasons.push(
        `Vous devez recharger votre portefeuille d’au moins ${missingAmount} FCFA.`,
      );
    }

    const canAccept =
      isApproved &&
      !provider.isHidden &&
      !hasActiveWork &&
      hasSufficientBalance;

    return {
      canAccept,

      reasons,

      serviceAmount:
        pricing.serviceAmount,

      commissionRate:
        pricing.commissionRate,

      nominalCommission:
        pricing.nominalCommission,

      commissionAmount:
        pricing.commissionAmount,

      clientTotalAmount:
        pricing.clientTotalAmount,

      currency: pricing.currency,

      freeTrialAvailable:
        pricing.freeTrialAvailable,

      freeTrialEligible:
        pricing.freeTrialEligible,

      usesFreeTrial:
        pricing.usesFreeTrial,

      freeTrialMaxCommission:
        pricing.freeTrialMaxCommission,

      wallet: {
        balance: wallet.balance,

        reservedBalance:
          wallet.reservedBalance,

        availableBalance,

        minimumWalletBalance:
          pricing.minimumWalletBalance,

        requiredBalance,

        missingAmount,

        hasSufficientBalance,

        balanceAfterCompletion:
          canAccept
            ? wallet.balance -
              pricing.commissionAmount
            : null,
      },

      isApproved,

      hasActiveWork,

      message: canAccept
        ? pricing.usesFreeTrial
          ? 'Cette mission est éligible à votre essai gratuit.'
          : 'Vous pouvez accepter cette mission.'
        : reasons.join(' '),
    };
  }
}
