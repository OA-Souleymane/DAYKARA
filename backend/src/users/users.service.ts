import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import * as bcrypt from "bcrypt";

import { PrismaService } from "../prisma/prisma.service";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { UpdateUserDto } from "./dto/update-user.dto";

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async updateMe(
    userId: string,
    dto: UpdateUserDto,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
        },
      });

    if (!user) {
      throw new NotFoundException(
        "Utilisateur introuvable.",
      );
    }

    if (dto.phone !== undefined) {
      const existingPhone =
        await this.prisma.user.findFirst({
          where: {
            phone: dto.phone.trim(),
            NOT: {
              id: userId,
            },
          },
          select: {
            id: true,
          },
        });

      if (existingPhone) {
        throw new BadRequestException(
          "Ce numéro de téléphone est déjà utilisé.",
        );
      }
    }

    return this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        ...(dto.fullName !== undefined
          ? {
              fullName: dto.fullName.trim(),
            }
          : {}),

        ...(dto.phone !== undefined
          ? {
              phone: dto.phone.trim(),
            }
          : {}),
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isEmailVerified: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ) {
    const user =
      await this.prisma.user.findUnique({
        where: {
          id: userId,
        },
        select: {
          id: true,
          password: true,
        },
      });

    if (!user) {
      throw new NotFoundException(
        "Utilisateur introuvable.",
      );
    }

    const currentPasswordIsValid =
      await bcrypt.compare(
        dto.currentPassword,
        user.password,
      );

    if (!currentPasswordIsValid) {
      throw new BadRequestException(
        "Le mot de passe actuel est incorrect.",
      );
    }

    const samePassword =
      await bcrypt.compare(
        dto.newPassword,
        user.password,
      );

    if (samePassword) {
      throw new BadRequestException(
        "Le nouveau mot de passe doit être différent de l’ancien.",
      );
    }

    const hashedPassword =
      await bcrypt.hash(
        dto.newPassword,
        10,
      );

    await this.prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        password: hashedPassword,
      },
    });

    return {
      message:
        "Mot de passe modifié avec succès.",
    };
  }
}