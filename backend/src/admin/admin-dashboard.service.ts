import { Injectable } from "@nestjs/common";
import {
  ProviderVerificationStatus,
  UserRole,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AdminDashboardService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async getStatistics() {
    const [
      clients,
      providers,
      pendingProviders,
      approvedProviders,
      rejectedProviders,
      missions,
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
    ]);

    return {
      clients,
      providers,
      providerProfiles: {
        pending: pendingProviders,
        approved: approvedProviders,
        rejected: rejectedProviders,
      },
      missions,
    };
  }
}