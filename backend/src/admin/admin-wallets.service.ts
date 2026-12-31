import {
  Injectable,
  BadRequestException,
  ForbiddenException,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";

import {
  Prisma,
  UserRole,
  ProviderVerificationStatus,
  WalletTransactionType,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";

import { WalletOperationsService } from "../wallet/wallet-operations.service";

import { AdjustWalletDto } from "./dto/adjust-wallet.dto";
import { WalletTransactionsQueryDto } from "./dto/wallet-transactions-query.dto";

import { activityDayKey, activityDays } from "../auth/daily-activity";
import { summarizeFinancialDays, type FinancialRow } from "./financial-trends";

type TransactionClient = Prisma.TransactionClient;

@Injectable()
export class AdminWalletsService {
  constructor(
    private readonly prisma: PrismaService,

    private readonly walletOperations:
      WalletOperationsService,
  ) {}

  /*
   * ============================================================
   * VÉRIFIER L'ADMINISTRATEUR
   * ============================================================
   */

  private async ensureAdmin(
    adminId: string,
    db: TransactionClient = this.prisma,
  ) {
    const user = await db.user.findUnique({
      where: {
        id: adminId,
      },

      select: {
        id: true,
        role: true,
      },
    });

    if (!user || user.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        "Accès réservé à l'administration.",
      );
    }

    return user;
  }

  /*
   * ============================================================
   * PARAMÈTRES FINANCIERS
   * ============================================================
   */

  private async getSettings() {
    return this.prisma.platformSettings.upsert({
      where: {
        id: "global",
      },

      update: {},

      create: {
        id: "global",
        commissionRateBps: 1500,
        minimumWalletBalance: 2000,
        freeTrialMaxCommission: 1000,
      },
    });
  }

  /*
   * ============================================================
   * PAGINATION
   * ============================================================
   */

  private getPagination(
    page = 1,
    limit = 20,
  ) {
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      page > 100000 ||
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100
    ) {
      throw new BadRequestException(
        "Paramètres de pagination invalides.",
      );
    }

    return {
      page,
      limit,
      skip: (page - 1) * limit,
    };
  }

  private getMeta(
    total: number,
    page: number,
    limit: number,
  ) {
    return {
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPreviousPage: page > 1,
    };
  }

  /*
   * ============================================================
   * TABLEAU DE BORD FINANCIER
   * ============================================================
   */

  async getDashboard(adminId: string) {
    await this.ensureAdmin(adminId);

    const settings = await this.getSettings();
    const today = activityDayKey();
    const days = activityDays(today, 90);

    const [
      walletsCount,
      providersCount,
      walletTotals,
      commissionTotals,
      rechargeTotals,
      adminCreditTotals,
      adminDebitTotals,
      pendingRecharges,
      freeTrialsUsed,
      activeWorks,
      trendRows,
    ] = await this.prisma.$transaction([
      this.prisma.providerWallet.count(),

      this.prisma.providerProfile.count(),

      this.prisma.providerWallet.aggregate({
        _sum: {
          balance: true,
          reservedBalance: true,
        },
      }),

      this.prisma.walletTransaction.aggregate({
        where: {
          type: WalletTransactionType.COMMISSION,
        },

        _sum: {
          amount: true,
        },
      }),

      this.prisma.walletTransaction.aggregate({
        where: {
          type: WalletTransactionType.RECHARGE,
        },

        _sum: {
          amount: true,
        },
      }),

      this.prisma.walletTransaction.aggregate({
        where: {
          type: WalletTransactionType.ADMIN_CREDIT,
        },

        _sum: {
          amount: true,
        },
      }),

      this.prisma.walletTransaction.aggregate({
        where: {
          type: WalletTransactionType.ADMIN_DEBIT,
        },

        _sum: {
          amount: true,
        },
      }),

      this.prisma.walletRecharge.count({
        where: {
          status: "PENDING",
        },
      }),

      this.prisma.providerProfile.count({
        where: {
          freeTrialUsedAt: {
            not: null,
          },
        },
      }),

      this.prisma.providerActiveWork.count(),

      // Only recorded wallet entries: reservations and pending/test payments
      // do not produce ledger entries and therefore do not inflate this curve.
      this.prisma.$queryRaw<FinancialRow[]>`
        SELECT to_char("createdAt", 'YYYY-MM-DD') AS "day",
               "type"::text AS "type", SUM("amount")::bigint AS "amount",
               COUNT(*)::int AS "count"
        FROM "WalletTransaction"
        WHERE "createdAt" >= ${days[0]}::date
          AND "createdAt" < (${today}::date + INTERVAL '1 day')
        GROUP BY 1, 2
        ORDER BY 1, 2
      `,
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

    const totalBalance =
      walletTotals._sum.balance ?? 0;

    const totalReservedBalance =
      walletTotals._sum.reservedBalance ?? 0;

    return {
      currency: "XOF",

      walletsCount,
      providersCount,

      totalBalance,

      totalReservedBalance,

      totalAvailableBalance:
        totalBalance - totalReservedBalance,

      totalCommissions: Math.abs(
        commissionTotals._sum.amount ?? 0,
      ),

      totalRecharges:
        rechargeTotals._sum.amount ?? 0,

      totalAdminCredits:
        adminCreditTotals._sum.amount ?? 0,

      totalAdminDebits: Math.abs(
        adminDebitTotals._sum.amount ?? 0,
      ),

      pendingRecharges,

      freeTrialsUsed,

      freeTrialsRemaining:
        providersCount - freeTrialsUsed,

      activeWorks,

      financialTrend: { today, timezone: "UTC", days: summarizeFinancialDays(days, trendRows) },

      settings: {
        commissionRate:
          settings.commissionRateBps / 100,

        minimumWalletBalance:
          settings.minimumWalletBalance,

        freeTrialMaxCommission:
          settings.freeTrialMaxCommission,
      },
    };
  }

  /*
   * ============================================================
   * LISTE DES PORTEFEUILLES
   * ============================================================
   */

  async getAdminCreditBeneficiaries(adminId: string, page = 1, limit = 10) {
    await this.ensureAdmin(adminId);
    const pagination = this.getPagination(page, limit);
    const [summaries, rows] = await this.prisma.$transaction([
      this.prisma.$queryRaw<{
        totalCredited: bigint; operationsCount: number; beneficiariesCount: number;
      }[]>`
        SELECT COALESCE(SUM(t."amount"), 0)::bigint AS "totalCredited",
               COUNT(*)::int AS "operationsCount",
               COUNT(DISTINCT t."walletId")::int AS "beneficiariesCount"
        FROM "WalletTransaction" t
        WHERE t."type" = 'ADMIN_CREDIT'
      `,
      this.prisma.$queryRaw<{
        providerId: string; fullName: string; jobTitle: string;
        totalCredited: bigint; creditsCount: number; lastCreditAt: Date;
      }[]>`
        SELECT p."id" AS "providerId", u."fullName", p."jobTitle",
               SUM(t."amount")::bigint AS "totalCredited",
               COUNT(*)::int AS "creditsCount",
               MAX(t."createdAt") AS "lastCreditAt"
        FROM "WalletTransaction" t
        JOIN "ProviderWallet" w ON w."id" = t."walletId"
        JOIN "ProviderProfile" p ON p."id" = w."providerId"
        JOIN "User" u ON u."id" = p."userId"
        WHERE t."type" = 'ADMIN_CREDIT'
        GROUP BY p."id", u."fullName", p."jobTitle"
        ORDER BY "lastCreditAt" DESC, p."id" ASC
        LIMIT ${pagination.limit} OFFSET ${pagination.skip}
      `,
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const summary = summaries[0];
    const total = summary.beneficiariesCount;
    return {
      currency: "XOF",
      summary: {
        totalCredited: Number(summary.totalCredited),
        operationsCount: summary.operationsCount,
        beneficiariesCount: total,
      },
      data: rows.map(row => ({ ...row, totalCredited: Number(row.totalCredited) })),
      meta: this.getMeta(total, pagination.page, pagination.limit),
    };
  }

  async findAll(
    adminId: string,
    page = 1,
    limit = 20,
    q?: string,
  ) {
    await this.ensureAdmin(adminId);

    const settings = await this.getSettings();

    const pagination = this.getPagination(
      page,
      limit,
    );

    const search = q?.trim();

    const where: Prisma.ProviderProfileWhereInput =
      search
        ? {
            OR: [
              {
                jobTitle: {
                  contains: search,
                  mode: "insensitive",
                },
              },

              {
                city: {
                  contains: search,
                  mode: "insensitive",
                },
              },

              {
                user: {
                  fullName: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },

              {
                user: {
                  email: {
                    contains: search,
                    mode: "insensitive",
                  },
                },
              },

              {
                user: {
                  phone: {
                    contains: search,
                  },
                },
              },
            ],
          }
        : {};

    const [providers, total] =
      await this.prisma.$transaction([
        this.prisma.providerProfile.findMany({
          where,

          skip: pagination.skip,

          take: pagination.limit,

          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "asc",
            },
          ],

          include: {
            wallet: true,

            activeWork: true,

            user: {
              select: {
                id: true,
                fullName: true,
                email: true,
                phone: true,
              },
            },
          },
        }),

        this.prisma.providerProfile.count({
          where,
        }),
      ]);

    const data = providers.map((provider) => {
      const balance =
        provider.wallet?.balance ?? 0;

      const reservedBalance =
        provider.wallet?.reservedBalance ?? 0;

      const availableBalance =
        balance - reservedBalance;

      const isApproved =
        provider.isVerified &&
        provider.verificationStatus ===
          ProviderVerificationStatus.APPROVED;

      const isVisible =
        !provider.isHidden && isApproved &&
        !!provider.wallet && reservedBalance >= 0 &&
        balance >= reservedBalance &&
        availableBalance >= Math.max(0, settings.minimumWalletBalance);

      return {
        providerId: provider.id,

        walletId: provider.wallet?.id ?? null,

        fullName: provider.user.fullName,

        email: provider.user.email,

        phone: provider.user.phone,

        jobTitle: provider.jobTitle,

        category: provider.category,

        city: provider.city,

        verificationStatus:
          provider.verificationStatus,

        currency: "XOF",

        balance,

        reservedBalance,

        availableBalance,

        minimumWalletBalance:
          settings.minimumWalletBalance,

        isVisible,

        hasActiveWork: !!provider.activeWork,

        freeTrialUsed:
          !!provider.freeTrialUsedAt,

        freeTrialUsedAt:
          provider.freeTrialUsedAt,

        updatedAt:
          provider.wallet?.updatedAt ?? null,
      };
    });

    return {
      data,

      meta: this.getMeta(
        total,
        page,
        limit,
      ),
    };
  }

  /*
   * ============================================================
   * DÉTAIL DU PORTEFEUILLE
   * ============================================================
   */

  async findOne(
    adminId: string,
    providerId: string,
  ) {
    await this.ensureAdmin(adminId);

    const settings = await this.getSettings();

    const provider =
      await this.prisma.providerProfile.findUnique({
        where: {
          id: providerId,
        },

        include: {
          user: {
            select: {
              id: true,
              fullName: true,
              email: true,
              phone: true,
            },
          },

          wallet: true,

          activeWork: true,
        },
      });

    if (!provider) {
      throw new NotFoundException(
        "Prestataire introuvable.",
      );
    }

    const balance =
      provider.wallet?.balance ?? 0;

    const reservedBalance =
      provider.wallet?.reservedBalance ?? 0;

    const availableBalance =
      balance - reservedBalance;

    const isApproved =
      provider.isVerified &&
      provider.verificationStatus ===
        ProviderVerificationStatus.APPROVED;

    return {
      providerId: provider.id,

      walletId: provider.wallet?.id ?? null,

      provider: {
        id: provider.id,

        fullName: provider.user.fullName,

        email: provider.user.email,

        phone: provider.user.phone,

        jobTitle: provider.jobTitle,

        city: provider.city,

        verificationStatus:
          provider.verificationStatus,

        missionsDone:
          provider.missionsDone,
      },

      currency: "XOF",

      balance,

      reservedBalance,

      availableBalance,

      minimumWalletBalance:
        settings.minimumWalletBalance,

      missingMinimumAmount: Math.max(
        0,
        settings.minimumWalletBalance -
          availableBalance,
      ),

      commissionRate:
        settings.commissionRateBps / 100,

      isVisible:
        !provider.isHidden && isApproved &&
        !!provider.wallet && reservedBalance >= 0 &&
        balance >= reservedBalance &&
        availableBalance >= Math.max(0, settings.minimumWalletBalance),

      freeTrial: {
        used: !!provider.freeTrialUsedAt,

        available:
          !provider.freeTrialUsedAt &&
          settings.freeTrialMaxCommission > 0,

        usedAt:
          provider.freeTrialUsedAt,

        maximumCommission:
          settings.freeTrialMaxCommission,
      },

      activeWork:
        provider.activeWork,

      createdAt:
        provider.wallet?.createdAt ?? null,

      updatedAt:
        provider.wallet?.updatedAt ?? null,
    };
  }

  // ============================================================
  // HISTORIQUE GLOBAL DES TRANSACTIONS
  // ============================================================

  async getGlobalTransactions(
    adminId: string,
    query: WalletTransactionsQueryDto,
  ) {
    await this.ensureAdmin(adminId);
    const { page, limit, skip } = this.getPagination(
      query.page ?? 1, query.limit ?? 20,
    );
    const where: Prisma.WalletTransactionWhereInput = {};
    if (query.type) where.type = query.type;

    const from = query.dateFrom
      ? new Date(`${query.dateFrom}T00:00:00.000Z`) : undefined;
    const to = query.dateTo
      ? new Date(`${query.dateTo}T00:00:00.000Z`) : undefined;
    if ((from && !Number.isFinite(from.getTime())) ||
        (to && !Number.isFinite(to.getTime())) ||
        (from && to && from > to)) {
      throw new BadRequestException("Période invalide.");
    }
    if (from || to) {
      if (to) to.setUTCDate(to.getUTCDate() + 1);
      where.createdAt = {
        ...(from ? { gte: from } : {}),
        ...(to ? { lt: to } : {}),
      };
    }
    const q = query.q?.trim();
    if (q) {
      const match = { contains: q, mode: "insensitive" as const };
      where.OR = [
        { id: match },
        { idempotencyKey: match },
        { description: match },
        { wallet: { provider: { user: { fullName: match } } } },
        { wallet: { provider: { user: { phone: match } } } },
        { wallet: { provider: { user: { email: match } } } },
        { admin: { fullName: match } },
        { mission: { title: match } },
        { contactRequest: { title: match } },
        { recharge: { reference: match } },
      ];
    }
    const [transactions, total, grouped] = await this.prisma.$transaction([
      this.prisma.walletTransaction.findMany({
        where, skip, take: limit,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        include: {
          wallet: { select: {
            id: true, currency: true,
            provider: { select: {
              id: true, jobTitle: true, city: true,
              user: { select: { fullName: true, email: true, phone: true } },
            } },
          } },
          admin: { select: { id: true, fullName: true } },
          mission: { select: { id: true, title: true } },
          contactRequest: { select: { id: true, title: true } },
          recharge: { select: { id: true, reference: true, operator: true, status: true } },
        },
      }),
      this.prisma.walletTransaction.count({ where }),
      
      this.prisma.walletTransaction.groupBy({
        by: ["type"],
        where,
        orderBy: {
          type: "asc",
        },
        _sum: {
          amount: true,
        },
      }),

    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
    const amount = (type: WalletTransactionType) =>
      grouped.find((group) => group.type === type)?._sum?.amount ?? 0;
    return {
      currency: "XOF",
      summary: {
        totalTransactions: total,
        totalCommissions: Math.abs(amount(WalletTransactionType.COMMISSION)),
        totalRecharges: amount(WalletTransactionType.RECHARGE),
        totalAdminCredits: amount(WalletTransactionType.ADMIN_CREDIT),
        totalAdminDebits: Math.abs(amount(WalletTransactionType.ADMIN_DEBIT)),
        totalRefunds: amount(WalletTransactionType.REFUND),
      },
      data: transactions.map((transaction) => ({
        id: transaction.id,
        type: transaction.type,
        amount: transaction.amount,
        currency: transaction.wallet.currency,
        direction: transaction.amount >= 0 ? "CREDIT" : "DEBIT",
        balanceBefore: transaction.balanceBefore,
        balanceAfter: transaction.balanceAfter,
        description: transaction.description,
        reference: transaction.idempotencyKey,
        createdAt: transaction.createdAt,
        walletId: transaction.wallet.id,
        provider: {
          id: transaction.wallet.provider.id,
          fullName: transaction.wallet.provider.user.fullName,
          email: transaction.wallet.provider.user.email,
          phone: transaction.wallet.provider.user.phone,
          jobTitle: transaction.wallet.provider.jobTitle,
          city: transaction.wallet.provider.city,
        },
        admin: transaction.admin,
        mission: transaction.mission,
        contactRequest: transaction.contactRequest,
        recharge: transaction.recharge,
      })),
      meta: this.getMeta(total, page, limit),
    };
  }

  /*
   * ============================================================
   * HISTORIQUE DES TRANSACTIONS
   * ============================================================
   */

  async getTransactions(
    adminId: string,
    providerId: string,
    page = 1,
    limit = 20,
  ) {
    await this.ensureAdmin(adminId);

    const pagination = this.getPagination(
      page,
      limit,
    );

    const provider =
      await this.prisma.providerProfile.findUnique({
        where: {
          id: providerId,
        },

        include: {
          wallet: true,
        },
      });

    if (!provider) {
      throw new NotFoundException(
        "Prestataire introuvable.",
      );
    }

    if (!provider.wallet) {
      return {
        data: [],

        meta: this.getMeta(
          0,
          page,
          limit,
        ),
      };
    }

    const where = {
      walletId: provider.wallet.id,
    };

    const [transactions, total] =
      await this.prisma.$transaction([
        this.prisma.walletTransaction.findMany({
          where,

          skip: pagination.skip,

          take: pagination.limit,

          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "desc",
            },
          ],

          include: {
            admin: {
              select: {
                id: true,
                fullName: true,
              },
            },

            mission: {
              select: {
                id: true,
                title: true,
              },
            },

            contactRequest: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        }),

        this.prisma.walletTransaction.count({
          where,
        }),
      ]);

    return {
      data: transactions.map((transaction) => ({
        ...transaction,

        currency: "XOF",

        direction:
          transaction.amount >= 0
            ? "CREDIT"
            : "DEBIT",
      })),

      meta: this.getMeta(
        total,
        page,
        limit,
      ),
    };
  }

  /*
   * ============================================================
   * HISTORIQUE DES RECHARGEMENTS
   * ============================================================
   */

  async getRecharges(
    adminId: string,
    providerId: string,
    page = 1,
    limit = 20,
  ) {
    await this.ensureAdmin(adminId);

    const pagination = this.getPagination(
      page,
      limit,
    );

    const provider =
      await this.prisma.providerProfile.findUnique({
        where: {
          id: providerId,
        },

        include: {
          wallet: true,
        },
      });

    if (!provider) {
      throw new NotFoundException(
        "Prestataire introuvable.",
      );
    }

    if (!provider.wallet) {
      return {
        data: [],

        meta: this.getMeta(
          0,
          page,
          limit,
        ),
      };
    }

    const where = {
      walletId: provider.wallet.id,
    };

    const [data, total] =
      await this.prisma.$transaction([
        this.prisma.walletRecharge.findMany({
          where,

          skip: pagination.skip,

          take: pagination.limit,

          orderBy: [
            {
              createdAt: "desc",
            },
            {
              id: "desc",
            },
          ],
        }),

        this.prisma.walletRecharge.count({
          where,
        }),
      ]);

    return {
      data,

      meta: this.getMeta(
        total,
        page,
        limit,
      ),
    };
  }

  /*
   * ============================================================
   * CRÉDIT ADMINISTRATIF
   * ============================================================
   */

  async credit(
    adminId: string,
    providerId: string,
    dto: AdjustWalletDto,
  ) {
    return this.adjustBalance(
      adminId,
      providerId,
      dto,
      WalletTransactionType.ADMIN_CREDIT,
    );
  }

  /*
   * ============================================================
   * DÉBIT ADMINISTRATIF
   * ============================================================
   */

  async debit(
    adminId: string,
    providerId: string,
    dto: AdjustWalletDto,
  ) {
    return this.adjustBalance(
      adminId,
      providerId,
      dto,
      WalletTransactionType.ADMIN_DEBIT,
    );
  }

  /*
   * ============================================================
   * MOTEUR D'AJUSTEMENT FINANCIER
   * ============================================================
   */

  private async adjustBalance(
    adminId: string,
    providerId: string,
    dto: AdjustWalletDto,
    type:
      | typeof WalletTransactionType.ADMIN_CREDIT
      | typeof WalletTransactionType.ADMIN_DEBIT,
  ) {
    if (
      !Number.isSafeInteger(dto.amount) ||
      dto.amount <= 0 ||
      dto.amount > 2147483647
    ) {
      throw new BadRequestException(
        "Le montant doit être un entier positif valide.",
      );
    }

    const reason = dto.reason?.trim();

    if (
      !reason ||
      reason.length < 5 ||
      reason.length > 1000
    ) {
      throw new BadRequestException(
        "Veuillez renseigner un motif valide.",
      );
    }

    if (
      !dto.requestId ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        dto.requestId,
      )
    ) {
      throw new BadRequestException(
        "Identifiant de requête invalide.",
      );
    }

    const isCredit =
      type === WalletTransactionType.ADMIN_CREDIT;

    const signedAmount = isCredit
      ? dto.amount
      : -dto.amount;

    const idempotencyKey =
      `admin-adjustment:${dto.requestId.toLowerCase()}`;

    try {
      return await this.walletOperations.runTransaction(
        async (tx) => {
          await this.ensureAdmin(
            adminId,
            tx,
          );

          const provider =
            await tx.providerProfile.findUnique({
              where: {
                id: providerId,
              },
            });

          if (!provider) {
            throw new NotFoundException(
              "Prestataire introuvable.",
            );
          }

          const wallet =
            await this.walletOperations.getOrCreateWallet(
              tx,
              providerId,
            );

          /*
           * Vérification anti-double opération.
           */

          const existingTransaction =
            await tx.walletTransaction.findUnique({
              where: {
                idempotencyKey,
              },
            });

          if (existingTransaction) {
            if (
              existingTransaction.walletId !==
                wallet.id ||
              existingTransaction.type !== type ||
              existingTransaction.amount !==
                signedAmount ||
              existingTransaction.adminId !==
                adminId ||
              existingTransaction.description !==
                reason
            ) {
              throw new ConflictException(
                "Cet identifiant de requête a déjà été utilisé pour une autre opération.",
              );
            }

            return {
              message:
                "Cette opération a déjà été effectuée.",

              alreadyProcessed: true,

              transaction:
                existingTransaction,

              wallet: {
                id: wallet.id,

                balance: wallet.balance,

                reservedBalance:
                  wallet.reservedBalance,

                availableBalance:
                  wallet.balance -
                  wallet.reservedBalance,

                currency: wallet.currency,
              },
            };
          }

          /*
           * Calcul du solde disponible.
           */

          const availableBalance =
            wallet.balance -
            wallet.reservedBalance;

          if (
            wallet.balance < 0 ||
            wallet.reservedBalance < 0 ||
            availableBalance < 0
          ) {
            throw new ConflictException(
              "Le portefeuille présente une incohérence financière.",
            );
          }

          /*
           * Interdiction de débiter une commission
           * déjà réservée.
           */

          if (
            !isCredit &&
            dto.amount > availableBalance
          ) {
            throw new BadRequestException(
              `Solde disponible insuffisant. Montant maximum autorisé : ${availableBalance} FCFA.`,
            );
          }

          const balanceBefore =
            wallet.balance;

          const balanceAfter =
            balanceBefore + signedAmount;

          if (
            !Number.isSafeInteger(balanceAfter) ||
            balanceAfter > 2147483647 ||
            balanceAfter < wallet.reservedBalance
          ) {
            throw new BadRequestException(
              "Le nouveau solde est invalide.",
            );
          }

          /*
           * Mise à jour conditionnelle du portefeuille.
           */

          const updated =
            await tx.providerWallet.updateMany({
              where: {
                id: wallet.id,

                balance:
                  wallet.balance,

                reservedBalance:
                  wallet.reservedBalance,
              },

              data: {
                balance: balanceAfter,
              },
            });

          if (updated.count !== 1) {
            throw new ConflictException(
              "Le portefeuille a été modifié simultanément. Veuillez réessayer.",
            );
          }

          /*
           * Enregistrement de la transaction.
           */

          const transaction =
            await tx.walletTransaction.create({
              data: {
                walletId: wallet.id,

                type,

                amount: signedAmount,

                balanceBefore,

                balanceAfter,

                idempotencyKey,

                description: reason,

                adminId,
              },
            });

          await tx.adminAuditLog.create({data: {actorId: adminId, action: isCredit ? "WALLET_CREDITED" : "WALLET_DEBITED", targetType: "ProviderProfile", targetId: providerId, outcome: "SUCCESS", reason, beforeData: {balance: balanceBefore}, afterData: {balance: balanceAfter, transactionId: transaction.id, amount: signedAmount}}});
          return {
            message: isCredit
              ? "Portefeuille crédité avec succès."
              : "Portefeuille débité avec succès.",

            alreadyProcessed: false,

            transaction,

            wallet: {
              id: wallet.id,

              balance: balanceAfter,

              reservedBalance:
                wallet.reservedBalance,

              availableBalance:
                balanceAfter -
                wallet.reservedBalance,

              currency: wallet.currency,
            },
          };
        },
      );
    } catch (error) {
      if (
        error instanceof
          Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        throw new ConflictException(
          "Une opération identique est en cours ou a déjà été enregistrée. Réessayez avec le même identifiant de requête.",
        );
      }

      throw error;
    }
  }
}