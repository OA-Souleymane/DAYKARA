import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { WalletOperationsService } from "../wallet/wallet-operations.service";
import { auditMutation, requireAdminPermission, snapshot } from "../admin-security/audit-transaction";

@Injectable()
export class AdminMissionPhotosService {
  constructor(private readonly prisma: PrismaService, private readonly operations: WalletOperationsService) {}

  async list(page: number) {
    const limit = 20;
    const where = { imageUrl: { not: null } };
    const [data, total] = await this.prisma.$transaction([
      this.prisma.mission.findMany({
        where, skip: (page - 1) * limit, take: limit,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true, title: true, category: true, city: true, status: true, imageUrl: true,
          imageSize: true, imageWidth: true, imageHeight: true, createdAt: true,
          client: { select: { id: true, fullName: true } },
        },
      }),
      this.prisma.mission.count({ where }),
    ]);
    return { data, total, page, totalPages: Math.max(1, Math.ceil(total / limit)) };
  }

  async remove(adminId: string, missionId: string, version: string) {
    return this.operations.runTransaction(async tx => {
      const actor = await requireAdminPermission(tx, adminId, "missions.photos.remove");
      const before = await tx.mission.findUnique({
        where: { id: missionId },
        select: { imageUrl: true, imageSize: true, imageWidth: true, imageHeight: true },
      });
      if (!before) throw new NotFoundException("Mission introuvable.");
      // Ne pas supprimer une nouvelle photo qui aurait remplacé celle contrôlée.
      if (before.imageUrl !== `/missions/${missionId}/photo?v=${version}`) {
        throw new ConflictException("La photo a changé. Actualisez la liste puis vérifiez-la de nouveau.");
      }
      await tx.missionPhoto.deleteMany({ where: { missionId } });
      const after = await tx.mission.update({
        where: { id: missionId },
        data: { imageUrl: null, imageSize: null, imageWidth: null, imageHeight: null },
        select: { imageUrl: true, imageSize: true, imageWidth: true, imageHeight: true },
      });
      await auditMutation(tx, actor, "MISSION_PHOTO_REMOVED", "Mission", missionId, snapshot(before), snapshot(after));
      return { message: "Photo supprimée." };
    });
  }
}
