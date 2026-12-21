import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { UserRole } from "@prisma/client";
import * as bcrypt from "bcryptjs";

import { PrismaService } from "../prisma/prisma.service";
import { CreateAdministratorDto } from "./dto/create-administrator.dto";

@Injectable()
export class AdminUsersService {
  constructor(private readonly prisma: PrismaService) {}

  private readonly publicUserSelect = {
    id: true,
    fullName: true,
    email: true,
    phone: true,
    role: true,
    isEmailVerified: true,
    createdAt: true,
  } as const;

  getClients() {
    return this.prisma.user.findMany({
      where: { role: UserRole.CLIENT },
      select: this.publicUserSelect,
      orderBy: { createdAt: "desc" },
    });
  }

  async getClient(id: string) {
    const client = await this.prisma.user.findFirst({
      where: { id, role: UserRole.CLIENT },
      select: {
        ...this.publicUserSelect,
        missions: {
          select: {
            id: true,
            title: true,
            category: true,
            city: true,
            district: true,
            description: true,
            budget: true,
            status: true,
            createdAt: true,
            updatedAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
      },
    });

    if (!client) {
      throw new NotFoundException("Client introuvable.");
    }

    return client;
  }

  getAdministrators() {
    return this.prisma.user.findMany({
      where: { role: UserRole.ADMIN },
      select: this.publicUserSelect,
      orderBy: { createdAt: "asc" },
    });
  }

  async createAdministrator(dto: CreateAdministratorDto) {
    const email = dto.email.trim().toLowerCase();
    const phone = dto.phone?.trim() || null;

    const existingEmail = await this.prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingEmail) {
      throw new BadRequestException("Cet email est déjà utilisé.");
    }

    if (phone) {
      const existingPhone = await this.prisma.user.findUnique({
        where: { phone },
        select: { id: true },
      });

      if (existingPhone) {
        throw new BadRequestException(
          "Ce numéro de téléphone est déjà utilisé.",
        );
      }
    }

    const password = await bcrypt.hash(dto.password, 10);

    return this.prisma.user.create({
      data: {
        fullName: dto.fullName.trim(),
        email,
        phone,
        password,
        role: UserRole.ADMIN,
        isEmailVerified: true,
        emailOtp: null,
        emailOtpExpires: null,
      },
      select: this.publicUserSelect,
    });
  }
}
