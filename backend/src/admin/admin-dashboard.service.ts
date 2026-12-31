import { Injectable } from "@nestjs/common";
import {
  Prisma,
  ProviderVerificationStatus,
  UserRole,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";
import { activityDayKey, activityDays, summarizeDailyActivity, type ActivityRow } from "../auth/daily-activity";

@Injectable()
export class AdminDashboardService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getStatistics() {
    const today = activityDayKey();
    const days = activityDays(today, 30);
    const [
      clients,
      providers,
      pendingProviders,
      approvedProviders,
      rejectedProviders,
      missions,
      dailyRows,
      activeClients,
      activeProviders,
      verifiedProviderAccounts,
      visibleRows,
      registrationRows,
    ] = await this.prisma.$transaction([
      this.prisma.user.count({
        where: {
          role: UserRole.CLIENT,
        },
      }),

      this.prisma.user.count({
        where: {
          role: UserRole.PROVIDER,
        },
      }),

      this.prisma.providerProfile.count({
        where: {
          verificationStatus:
            ProviderVerificationStatus.PENDING,
        },
      }),

      this.prisma.providerProfile.count({
        where: {
          verificationStatus:
            ProviderVerificationStatus.APPROVED,
        },
      }),

      this.prisma.providerProfile.count({
        where: {
          verificationStatus:
            ProviderVerificationStatus.REJECTED,
        },
      }),

      this.prisma.mission.count(),

      this.prisma.$queryRaw<ActivityRow[]>`
        SELECT to_char("day", 'YYYY-MM-DD') AS "day", "role"::text AS "role", COUNT(*)::int AS "count"
        FROM "DailyUserActivity"
        WHERE "day" >= ${days[0]}::date AND "day" <= ${today}::date
        GROUP BY "day", "role"
        ORDER BY "day", "role"
      `,
      this.prisma.user.count({
        where: { role: UserRole.CLIENT, isEmailVerified: true },
      }),
      this.prisma.user.count({
        where: {
          role: UserRole.PROVIDER,
          isEmailVerified: true,
          providerProfile: { is: {
            isVerified: true,
            isHidden: false,
            verificationStatus: ProviderVerificationStatus.APPROVED,
          } },
        },
      }),
      this.prisma.user.count({
        where: { role: UserRole.PROVIDER, isEmailVerified: true },
      }),
      // Match public search eligibility, including the configured minimum (even zero).
      this.prisma.$queryRaw<{ count: number }[]>`
        SELECT COUNT(*)::int AS "count"
        FROM "ProviderProfile" p
        JOIN "User" u ON u."id" = p."userId"
        JOIN "ProviderWallet" w ON w."providerId" = p."id"
        WHERE u."role" = 'PROVIDER'
          AND p."isVerified" = true AND p."isHidden" = false
          AND p."verificationStatus" = 'APPROVED'
          AND w."reservedBalance" >= 0 AND w."balance" >= w."reservedBalance"
          AND w."balance" - w."reservedBalance" >= GREATEST(0, COALESCE(
            (SELECT "minimumWalletBalance" FROM "PlatformSettings" WHERE "id" = 'global'), 2000
          ))
      `,
      this.prisma.$queryRaw<ActivityRow[]>`
        SELECT to_char("createdAt", 'YYYY-MM-DD') AS "day",
               "role"::text AS "role", COUNT(*)::int AS "count"
        FROM "User"
        WHERE "role" IN ('CLIENT', 'PROVIDER')
          AND "createdAt" >= ${days[0]}::date
          AND "createdAt" < (${today}::date + INTERVAL '1 day')
        GROUP BY 1, 2
        ORDER BY 1, 2
      `,
    ], { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });

    return {
      clients,
      providers,
      providerProfiles: {
        pending: pendingProviders,
        approved: approvedProviders,
        rejected: rejectedProviders,
      },
      missions,
      accounts: {
        activeClients,
        activeProviders,
        verifiedProviderAccounts,
        visibleProviders: visibleRows[0]?.count ?? 0,
        registrations: summarizeDailyActivity(days, registrationRows),
      },
      activity: {
        today,
        timezone: "UTC",
        days: summarizeDailyActivity(days, dailyRows),
      },
    };
  }
}