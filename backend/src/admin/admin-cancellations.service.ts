import {
  Injectable,
  ForbiddenException,
} from "@nestjs/common";

import {
  CancellationRequestStatus,
  CommissionStatus,
  UserRole,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";

@Injectable()
export class AdminCancellationsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  // =====================================================
  // VÉRIFICATION ADMINISTRATEUR
  // =====================================================

  private async ensureAdmin(adminId: string) {
    const admin = await this.prisma.user.findUnique({
      where: {
        id: adminId,
      },
      select: {
        role: true,
      },
    });

    if (!admin || admin.role !== UserRole.ADMIN) {
      throw new ForbiddenException(
        "Accès réservé aux administrateurs.",
      );
    }
  }

  // =====================================================
  // LISTE DES DEMANDES D'ANNULATION
  // =====================================================

  async findAll(adminId: string) {
    await this.ensureAdmin(adminId);

    const where = {
      cancellationStatus: {
        in: [
          CancellationRequestStatus.PENDING,
          CancellationRequestStatus.APPROVED,
          CancellationRequestStatus.REJECTED,
        ],
      },
    };

    const [missions, contactRequests] =
      await this.prisma.$transaction([
        this.prisma.mission.findMany({
          where,

          include: {
            client: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                email: true,
              },
            },

            assignedProvider: {
              select: {
                id: true,
                jobTitle: true,

                user: {
                  select: {
                    fullName: true,
                    phone: true,
                    email: true,
                  },
                },
              },
            },
          },
        }),

        this.prisma.contactRequest.findMany({
          where,

          include: {
            client: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                email: true,
              },
            },

            provider: {
              select: {
                id: true,
                jobTitle: true,

                user: {
                  select: {
                    fullName: true,
                    phone: true,
                    email: true,
                  },
                },
              },
            },
          },
        }),
      ]);

    // ===================================================
    // MISSIONS PUBLIQUES
    // ===================================================

    const missionItems = missions.map((mission) => ({
      id: mission.id,

      type: "MISSION" as const,

      title: mission.title,

      status: mission.status,

      city: mission.city,

      client: mission.client,

      provider: mission.assignedProvider
        ? {
            id: mission.assignedProvider.id,
            jobTitle: mission.assignedProvider.jobTitle,
            ...mission.assignedProvider.user,
          }
        : null,

      serviceAmount:
        mission.serviceAmount ?? mission.budget,

      commissionAmount:
        mission.commissionAmount ?? 0,

      reservedCommission:
        mission.commissionStatus ===
        CommissionStatus.RESERVED
          ? mission.commissionAmount ?? 0
          : 0,

      commissionStatus: mission.commissionStatus,

      clientTotalAmount: mission.clientTotalAmount,

      usesFreeTrial: mission.usesFreeTrial,

      cancellationStatus: mission.cancellationStatus,

      cancellationReason: mission.cancellationReason,

      cancellationRequestedAt:
        mission.cancellationRequestedAt,

      cancellationReviewedAt:
        mission.cancellationReviewedAt,

      cancellationReviewedBy:
        mission.cancellationReviewedBy,

      cancellationReviewNote:
        mission.cancellationReviewNote,
    }));

    // ===================================================
    // DEMANDES DIRECTES
    // ===================================================

    const contactItems = contactRequests.map(
      (request) => ({
        id: request.id,

        type: "CONTACT_REQUEST" as const,

        title: request.title,

        status: request.status,

        city: request.city,

        client: request.client ?? {
          id: null,
          fullName: request.guestName ?? "Client invité",
          phone: request.guestPhone,
          email: request.guestEmail,
        },

        provider: {
          id: request.provider.id,
          jobTitle: request.provider.jobTitle,
          ...request.provider.user,
        },

        serviceAmount:
          request.serviceAmount ?? request.budget,

        commissionAmount:
          request.commissionAmount ?? 0,

        reservedCommission:
          request.commissionStatus ===
          CommissionStatus.RESERVED
            ? request.commissionAmount ?? 0
            : 0,

        commissionStatus: request.commissionStatus,

        clientTotalAmount: request.clientTotalAmount,

        usesFreeTrial: request.usesFreeTrial,

        cancellationStatus: request.cancellationStatus,

        cancellationReason: request.cancellationReason,

        cancellationRequestedAt:
          request.cancellationRequestedAt,

        cancellationReviewedAt:
          request.cancellationReviewedAt,

        cancellationReviewedBy:
          request.cancellationReviewedBy,

        cancellationReviewNote:
          request.cancellationReviewNote,
      }),
    );

    // ===================================================
    // REGROUPEMENT ET TRI
    // ===================================================

    const data = [
      ...missionItems,
      ...contactItems,
    ].sort((a, b) => {
      const dateA =
        a.cancellationRequestedAt?.getTime() ?? 0;

      const dateB =
        b.cancellationRequestedAt?.getTime() ?? 0;

      return dateB - dateA;
    });

    // ===================================================
    // ADMINISTRATEURS RESPONSABLES
    // ===================================================

    const reviewerIds = [
      ...new Set(
        data
          .map((item) => item.cancellationReviewedBy)
          .filter(
            (id): id is string => Boolean(id),
          ),
      ),
    ];

    const reviewers =
      await this.prisma.user.findMany({
        where: {
          id: {
            in: reviewerIds,
          },
        },

        select: {
          id: true,
          fullName: true,
        },
      });

    const reviewerMap = new Map(
      reviewers.map((reviewer) => [
        reviewer.id,
        reviewer,
      ]),
    );

    // ===================================================
    // STATISTIQUES
    // ===================================================

    const pending = data.filter(
      (item) =>
        item.cancellationStatus ===
        CancellationRequestStatus.PENDING,
    );

    const approved = data.filter(
      (item) =>
        item.cancellationStatus ===
        CancellationRequestStatus.APPROVED,
    );

    const rejected = data.filter(
      (item) =>
        item.cancellationStatus ===
        CancellationRequestStatus.REJECTED,
    );

    return {
      currency: "XOF",

      summary: {
        total: data.length,

        pending: pending.length,

        approved: approved.length,

        rejected: rejected.length,

        totalReservedCommission: pending.reduce(
          (total, item) =>
            total + item.reservedCommission,
          0,
        ),
      },

      data: data.map((item) => ({
        ...item,

        reviewedBy:
          reviewerMap.get(
            item.cancellationReviewedBy ?? "",
          ) ?? null,
      })),
    };
  }
}