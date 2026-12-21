import {
  Injectable,
  NotFoundException,
} from "@nestjs/common";

import {
  MissionStatus,
  Prisma,
} from "@prisma/client";

import { PrismaService } from "../prisma/prisma.service";
import { AdminMissionsQueryDto } from "./dto/admin-missions-query.dto";

const missionListSelect = {
  id: true,
  title: true,
  category: true,
  city: true,
  district: true,
  status: true,
  budget: true,
  clientId: true,
  imageUrl: true,
  createdAt: true,
  updatedAt: true,

  client: {
    select: {
      id: true,
      fullName: true,
    },
  },

  assignedProvider: {
    select: {
      id: true,
      jobTitle: true,
      user: {
        select: {
          id: true,
          fullName: true,
        },
      },
    },
  },
} satisfies Prisma.MissionSelect;

@Injectable()
export class AdminMissionsService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async list(dto: AdminMissionsQueryDto) {
    const page = dto.page ?? 1;
    const limit = dto.limit ?? 20;
    const q = dto.q?.trim();

    const base: Prisma.MissionWhereInput = {
      ...(dto.origin === "GUEST"
        ? { clientId: null }
        : dto.origin === "REGISTERED"
          ? { clientId: { not: null } }
          : {}),

      ...(q
        ? {
            OR: [
              {
                title: {
                  contains: q,
                  mode: "insensitive",
                },
              },
              {
                category: {
                  contains: q,
                  mode: "insensitive",
                },
              },
              {
                city: {
                  contains: q,
                  mode: "insensitive",
                },
              },
              {
                district: {
                  contains: q,
                  mode: "insensitive",
                },
              },
              {
                description: {
                  contains: q,
                  mode: "insensitive",
                },
              },
              {
                client: {
                  is: {
                    fullName: {
                      contains: q,
                      mode: "insensitive",
                    },
                  },
                },
              },
              {
                assignedProvider: {
                  is: {
                    user: {
                      is: {
                        fullName: {
                          contains: q,
                          mode: "insensitive",
                        },
                      },
                    },
                  },
                },
              },
            ],
          }
        : {}),
    };

    const where: Prisma.MissionWhereInput = {
      ...base,
      ...(dto.status
        ? { status: dto.status }
        : {}),
    };

    const [
      data,
      total,
      draft,
      published,
      inProgress,
      completed,
      cancelled,
    ] = await this.prisma.$transaction([
      this.prisma.mission.findMany({
        where,

        orderBy: [
          { createdAt: "desc" },
          { id: "desc" },
        ],

        skip: (page - 1) * limit,
        take: limit,

        select: missionListSelect,
      }),

      this.prisma.mission.count({
        where,
      }),

      this.prisma.mission.count({
        where: {
          ...base,
          status: MissionStatus.DRAFT,
        },
      }),

      this.prisma.mission.count({
        where: {
          ...base,
          status: MissionStatus.PUBLISHED,
        },
      }),

      this.prisma.mission.count({
        where: {
          ...base,
          status: MissionStatus.IN_PROGRESS,
        },
      }),

      this.prisma.mission.count({
        where: {
          ...base,
          status: MissionStatus.COMPLETED,
        },
      }),

      this.prisma.mission.count({
        where: {
          ...base,
          status: MissionStatus.CANCELLED,
        },
      }),
    ]);

    const counts: Record<MissionStatus, number> = {
      DRAFT: draft,
      PUBLISHED: published,
      IN_PROGRESS: inProgress,
      COMPLETED: completed,
      CANCELLED: cancelled,
    };

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.max(
        1,
        Math.ceil(total / limit),
      ),
      counts,
    };
  }

  async detail(id: string) {
    const mission =
      await this.prisma.mission.findUnique({
        where: { id },

        select: {
          ...missionListSelect,
          description: true,
          completedAt: true,
          cancellationStatus: true,
        },
      });

    if (!mission) {
      throw new NotFoundException(
        "Mission introuvable.",
      );
    }

    return mission;
  }
}