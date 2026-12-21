
import {
  BadRequestException,
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';

import {
  Prisma,
  WalletTransactionType,
} from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service';

type TransactionClient = Prisma.TransactionClient;

type WorkReference =
  | {
      missionId: string;
      contactRequestId?: never;
    }
  | {
      missionId?: never;
      contactRequestId: string;
    };

const MAX_AMOUNT = 2147483647;

@Injectable()
export class WalletOperationsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // =====================================================
  // TRANSACTION SECURISEE AVEC NOUVELLES TENTATIVES
  // =====================================================

  async runTransaction<T>(
    operation: (tx: TransactionClient) => Promise<T>,
  ): Promise<T> {
    const maxRetries = 3;

    for (
      let attempt = 1;
      attempt <= maxRetries;
      attempt++
    ) {
      try {
        return await this.prisma.$transaction(
          operation,
          {
            isolationLevel:
              Prisma.TransactionIsolationLevel.Serializable,

            maxWait: 5000,

            timeout: 10000,
          },
        );
      } catch (error) {
        const retryable =
          error instanceof
            Prisma.PrismaClientKnownRequestError &&
          error.code === 'P2034';

        if (!retryable) {
          throw error;
        }

        if (attempt === maxRetries) {
          throw new ConflictException(
            'Une opération financière est déjà en cours. Veuillez réessayer.',
          );
        }

        await new Promise((resolve) =>
          setTimeout(resolve, attempt * 100),
        );
      }
    }

    throw new InternalServerErrorException(
      'Impossible de terminer la transaction.',
    );
  }

  // =====================================================
  // VALIDATION DES MONTANTS
  // =====================================================

  private validateAmount(
    amount: number,
    allowZero = false,
  ) {
    if (
      !Number.isSafeInteger(amount) ||
      amount < 0 ||
      amount > MAX_AMOUNT ||
      (!allowZero && amount === 0)
    ) {
      throw new BadRequestException(
        'Le montant financier est invalide.',
      );
    }
  }

  // =====================================================
  // VALIDATION DU PORTEFEUILLE
  // =====================================================

  private validateWallet(wallet: {
    balance: number;
    reservedBalance: number;
  }) {
    if (
      !Number.isSafeInteger(wallet.balance) ||
      !Number.isSafeInteger(
        wallet.reservedBalance,
      ) ||
      wallet.balance < 0 ||
      wallet.reservedBalance < 0 ||
      wallet.reservedBalance > wallet.balance
    ) {
      throw new InternalServerErrorException(
        'Incohérence détectée dans le portefeuille.',
      );
    }
  }

  // =====================================================
  // CREATION OU RECUPERATION DU PORTEFEUILLE
  // =====================================================

  async getOrCreateWallet(
    tx: TransactionClient,
    providerId: string,
  ) {
    const wallet = await tx.providerWallet.upsert({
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

    this.validateWallet(wallet);

    return wallet;
  }

  // =====================================================
  // VERIFICATION D'UNE REFERENCE DE PRESTATION
  // =====================================================

  private validateWorkReference(
    reference: WorkReference,
  ) {
    const hasMission =
      Boolean(reference.missionId);

    const hasContactRequest =
      Boolean(reference.contactRequestId);

    if (hasMission === hasContactRequest) {
      throw new BadRequestException(
        'Une seule référence de prestation est obligatoire.',
      );
    }
  }

  private getWorkKey(
    reference: WorkReference,
  ): string {
    this.validateWorkReference(reference);

    return reference.missionId
      ? `mission:${reference.missionId}`
      : `contact-request:${reference.contactRequestId}`;
  }

  // =====================================================
  // VERIFICATION DE LA PRESTATION ACTIVE
  // =====================================================

  async ensureActiveWork(
    tx: TransactionClient,
    providerId: string,
    reference: WorkReference,
  ) {
    this.validateWorkReference(reference);

    const activeWork =
      await tx.providerActiveWork.findUnique({
        where: {
          providerId,
        },
      });

    if (!activeWork) {
      throw new ConflictException(
        'Aucune prestation active trouvée.',
      );
    }

    const matches =
      activeWork.missionId ===
        (reference.missionId ?? null) &&
      activeWork.contactRequestId ===
        (reference.contactRequestId ?? null);

    if (!matches) {
      throw new ConflictException(
        'Cette prestation ne correspond pas à la prestation active.',
      );
    }

    return activeWork;
  }

  // =====================================================
  // BLOQUER LE PRESTATAIRE SUR UNE PRESTATION
  // =====================================================

  async createActiveWork(
    tx: TransactionClient,
    providerId: string,
    reference: WorkReference,
  ) {
    this.validateWorkReference(reference);

    const existing =
      await tx.providerActiveWork.findUnique({
        where: {
          providerId,
        },
      });

    if (existing) {
      throw new ConflictException(
        'Vous devez terminer votre prestation en cours avant d’en accepter une autre.',
      );
    }

    try {
      return await tx.providerActiveWork.create({
        data: {
          providerId,

          missionId:
            reference.missionId ?? null,

          contactRequestId:
            reference.contactRequestId ?? null,
        },
      });
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Cette prestation ou ce prestataire est déjà engagé.',
        );
      }

      throw error;
    }
  }

  // =====================================================
  // LIBERER LE PRESTATAIRE
  // =====================================================

  async releaseActiveWork(
    tx: TransactionClient,
    providerId: string,
    reference: WorkReference,
  ) {
    await this.ensureActiveWork(
      tx,
      providerId,
      reference,
    );

    return tx.providerActiveWork.delete({
      where: {
        providerId,
      },
    });
  }

  // =====================================================
  // RESERVATION DE LA COMMISSION
  // =====================================================

  async reserveCommission(
    tx: TransactionClient,
    providerId: string,
    commissionAmount: number,
    minimumWalletBalance: number,
    usesFreeTrial: boolean,
    reference: WorkReference,
  ) {
    this.validateAmount(
      commissionAmount,
      true,
    );

    this.validateAmount(
      minimumWalletBalance,
      true,
    );

    await this.ensureActiveWork(
      tx,
      providerId,
      reference,
    );

    const wallet =
      await this.getOrCreateWallet(
        tx,
        providerId,
      );

    // Seul un essai entierement offert dispense de reservation.
    if (usesFreeTrial && commissionAmount === 0) {
      return wallet;
    }

    const availableBalance =
      wallet.balance -
      wallet.reservedBalance;

    const requiredBalance = Math.max(
      minimumWalletBalance,
      commissionAmount + 1,
    );

    if (availableBalance < requiredBalance) {
      throw new BadRequestException(
        `Solde insuffisant. Rechargez votre portefeuille d’au moins ${
          requiredBalance - availableBalance
        } FCFA.`,
      );
    }

    if (commissionAmount === 0) {
      return wallet;
    }

    const result =
      await tx.providerWallet.updateMany({
        where: {
          id: wallet.id,

          balance: wallet.balance,

          reservedBalance:
            wallet.reservedBalance,
        },

        data: {
          reservedBalance: {
            increment: commissionAmount,
          },
        },
      });

    if (result.count !== 1) {
      throw new ConflictException(
        'Le solde du portefeuille a changé.',
      );
    }

    return tx.providerWallet.findUniqueOrThrow({
      where: {
        id: wallet.id,
      },
    });
  }

  // =====================================================
  // VERIFICATION DE LA COMMISSION ENREGISTREE
  // =====================================================

  private async getReservedCommission(
    tx: TransactionClient,
    providerId: string,
    reference: WorkReference,
  ) {
    await this.ensureActiveWork(
      tx,
      providerId,
      reference,
    );

    const select = {
      commissionAmount: true,
      commissionStatus: true,
      usesFreeTrial: true,
    } as const;

    const work = reference.missionId
      ? await tx.mission.findUnique({
          where: {
            id: reference.missionId,
          },
          select,
        })
      : await tx.contactRequest.findUnique({
          where: {
            id: reference.contactRequestId!,
          },
          select,
        });

    if (!work) {
      throw new NotFoundException(
        'Prestation introuvable.',
      );
    }

    if (
      work.commissionStatus !== 'RESERVED' ||
      work.commissionAmount === null
    ) {
      throw new ConflictException(
        'Aucune commission débitable ou libérable pour cette prestation.',
      );
    }

    this.validateAmount(
      work.commissionAmount,
      true,
    );

    return work.commissionAmount;
  }

  // =====================================================
  // ANNULATION DE LA RESERVATION
  // =====================================================

  async releaseCommission(
    tx: TransactionClient,
    providerId: string,
    reference: WorkReference,
  ) {
    const commissionAmount =
      await this.getReservedCommission(
        tx,
        providerId,
        reference,
      );

    const wallet =
      await this.getOrCreateWallet(
        tx,
        providerId,
      );

    if (
      wallet.reservedBalance <
      commissionAmount
    ) {
      throw new ConflictException(
        'Le montant réservé est insuffisant.',
      );
    }

    if (commissionAmount === 0) {
      return wallet;
    }

    const result =
      await tx.providerWallet.updateMany({
        where: {
          id: wallet.id,

          balance: wallet.balance,

          reservedBalance:
            wallet.reservedBalance,
        },

        data: {
          reservedBalance: {
            decrement: commissionAmount,
          },
        },
      });

    if (result.count !== 1) {
      throw new ConflictException(
        'Impossible de libérer la commission.',
      );
    }

    return tx.providerWallet.findUniqueOrThrow({
      where: {
        id: wallet.id,
      },
    });
  }

  // =====================================================
  // DEBIT DEFINITIF DE LA COMMISSION
  // =====================================================

  async debitCommission(
    tx: TransactionClient,
    providerId: string,
    reference: WorkReference,
  ) {
    const commissionAmount =
      await this.getReservedCommission(
        tx,
        providerId,
        reference,
      );

    const wallet =
      await this.getOrCreateWallet(
        tx,
        providerId,
      );

    if (commissionAmount === 0) {
      return {
        transaction: null,
        balance: wallet.balance,
        alreadyProcessed: false,
      };
    }

    const idempotencyKey =
      `commission:${this.getWorkKey(reference)}`;

    const existing =
      await tx.walletTransaction.findUnique({
        where: {
          idempotencyKey,
        },
      });

    if (existing) {
      if (
        existing.walletId !== wallet.id ||
        existing.amount !== -commissionAmount ||
        existing.type !== 'COMMISSION'
      ) {
        throw new ConflictException(
          'La référence financière est incohérente.',
        );
      }

      return {
        transaction: existing,
        balance: wallet.balance,
        alreadyProcessed: true,
      };
    }

    if (
      wallet.balance < commissionAmount ||
      wallet.reservedBalance < commissionAmount
    ) {
      throw new ConflictException(
        'Les fonds réservés sont insuffisants.',
      );
    }

    const balanceAfter =
      wallet.balance - commissionAmount;

    const result =
      await tx.providerWallet.updateMany({
        where: {
          id: wallet.id,

          balance: wallet.balance,

          reservedBalance:
            wallet.reservedBalance,
        },

        data: {
          balance: {
            decrement: commissionAmount,
          },

          reservedBalance: {
            decrement: commissionAmount,
          },
        },
      });

    if (result.count !== 1) {
      throw new ConflictException(
        'Le portefeuille a été modifié.',
      );
    }

    const transaction =
      await tx.walletTransaction.create({
        data: {
          walletId: wallet.id,

          type: WalletTransactionType.COMMISSION,

          amount: -commissionAmount,

          balanceBefore: wallet.balance,

          balanceAfter,

          idempotencyKey,

          missionId:
            reference.missionId ?? null,

          contactRequestId:
            reference.contactRequestId ?? null,

          description:
            'Commission DAYKARA sur prestation terminée',
        },
      });

    return {
      transaction,

      balance: balanceAfter,

      alreadyProcessed: false,
    };
  }

  // =====================================================
  // CONSOMMATION DE L'ESSAI GRATUIT
  // =====================================================

  async consumeFreeTrial(
    tx: TransactionClient,
    providerId: string,
    reference: WorkReference,
  ) {
    await this.ensureActiveWork(
      tx,
      providerId,
      reference,
    );

    const select = {
      usesFreeTrial: true,
      commissionAmount: true,
      commissionStatus: true,
    } as const;

    const work = reference.missionId
      ? await tx.mission.findUnique({
          where: {
            id: reference.missionId,
          },
          select,
        })
      : await tx.contactRequest.findUnique({
          where: {
            id: reference.contactRequestId!,
          },
          select,
        });

    if (
      !work ||
      !work.usesFreeTrial ||
      work.commissionAmount === null ||
      !(
        (work.commissionAmount === 0 &&
          work.commissionStatus === 'WAIVED') ||
        (work.commissionAmount > 0 &&
          work.commissionStatus === 'RESERVED')
      )
    ) {
      throw new ConflictException(
        'Cette prestation ne bénéficie pas de l’essai gratuit.',
      );
    }

    const usedAt = new Date();

    const result =
      await tx.providerProfile.updateMany({
        where: {
          id: providerId,

          freeTrialUsedAt: null,
        },

        data: {
          freeTrialUsedAt: usedAt,
        },
      });

    if (result.count !== 1) {
      throw new ConflictException(
        'Votre essai gratuit a déjà été utilisé.',
      );
    }

    return {
      used: true,
      usedAt,
    };
  }

  // =====================================================
  // CREDIT D'UN RECHARGEMENT CONFIRME
  // =====================================================

  // Cette méthode doit uniquement être appelée après
  // vérification du paiement auprès du fournisseur.

  async creditConfirmedRecharge(
    rechargeId: string,
    confirmation: {
      amount: number;
      currency: string;
      paymentProvider: string;
      externalReference: string;
    },
  ) {
    this.validateAmount(
      confirmation.amount,
    );

    if (
      confirmation.currency !== 'XOF' ||
      !confirmation.externalReference.trim() ||
      !confirmation.paymentProvider.trim()
    ) {
      throw new BadRequestException(
        'Confirmation de paiement invalide.',
      );
    }

    return this.runTransaction(async (tx) => {
      const recharge =
        await tx.walletRecharge.findUnique({
          where: {
            id: rechargeId,
          },

          include: {
            wallet: true,
            transaction: true,
          },
        });

      if (!recharge) {
        throw new NotFoundException(
          'Rechargement introuvable.',
        );
      }

      if (
        recharge.amount !== confirmation.amount ||
        recharge.currency !== confirmation.currency ||
        recharge.paymentProvider !==
          confirmation.paymentProvider ||
        (
          recharge.externalReference !== null &&
          recharge.externalReference !==
            confirmation.externalReference
        )
      ) {
        throw new ConflictException(
          'Les informations du paiement ne correspondent pas au rechargement.',
        );
      }

      if (recharge.status === 'SUCCEEDED') {
        if (!recharge.transaction) {
          throw new InternalServerErrorException(
            'Rechargement confirmé sans transaction financière.',
          );
        }

        return {
          alreadyProcessed: true,

          transaction: recharge.transaction,

          balance: recharge.wallet.balance,
        };
      }

      if (recharge.status !== 'PENDING') {
        throw new ConflictException(
          'Ce rechargement ne peut plus être confirmé.',
        );
      }

      const wallet = recharge.wallet;

      this.validateWallet(wallet);

      const balanceAfter =
        wallet.balance + recharge.amount;

      this.validateAmount(balanceAfter);

      const updatedRecharge =
        await tx.walletRecharge.updateMany({
          where: {
            id: recharge.id,
            status: 'PENDING',
          },

          data: {
            status: 'SUCCEEDED',

            externalReference:
              confirmation.externalReference,

            paidAt: new Date(),
          },
        });

      if (updatedRecharge.count !== 1) {
        throw new ConflictException(
          'Ce rechargement est déjà en cours de traitement.',
        );
      }

      const updatedWallet =
        await tx.providerWallet.updateMany({
          where: {
            id: wallet.id,

            balance: wallet.balance,

            reservedBalance:
              wallet.reservedBalance,
          },

          data: {
            balance: {
              increment: recharge.amount,
            },
          },
        });

      if (updatedWallet.count !== 1) {
        throw new ConflictException(
          'Le portefeuille a été modifié.',
        );
      }

      const transaction =
        await tx.walletTransaction.create({
          data: {
            walletId: wallet.id,

            type: WalletTransactionType.RECHARGE,

            amount: recharge.amount,

            balanceBefore: wallet.balance,

            balanceAfter,

            rechargeId: recharge.id,

            idempotencyKey:
              `recharge:${recharge.id}`,

            description:
              `Rechargement Mobile Money - ${recharge.operator}`,
          },
        });

      const provider = await tx.providerProfile.findUniqueOrThrow({where: {id: wallet.providerId}});
      await tx.notification.create({data: {userId: provider.userId, type: 'GENERAL', title: 'Recharge réussie', message: `Votre portefeuille a été crédité de ${recharge.amount} F CFA.`, data: {rechargeId: recharge.id, amount: recharge.amount, balanceBefore: wallet.balance, balanceAfter}}});

      return {
        alreadyProcessed: false,

        transaction,

        balance: balanceAfter,
      };
    });
  }
}
