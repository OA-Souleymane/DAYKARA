import { Body, Controller, ForbiddenException, Header, HttpCode, Post, Req, UseGuards } from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import { IsString, Matches } from "class-validator";
import { createHash } from "node:crypto";
import { PrismaService } from "../prisma/prisma.service";

class PushDeviceDto {
  @IsString()
  @Matches(/^(?:ExpoPushToken|ExponentPushToken)\[[A-Za-z0-9_-]{10,200}\]$/)
  token!: string;

  @IsString()
  @Matches(/^[a-f0-9]{64}$/)
  revokeSecret!: string;
}

const hash = (value: string) => createHash("sha256").update(value).digest("hex");

@Controller("notifications/push-devices")
export class AndroidPushController {
  constructor(private readonly db: PrismaService) {}

  @Post()
  @UseGuards(AuthGuard("jwt"))
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  async register(@Req() req: { user: { id: string } }, @Body() dto: PushDeviceDto) {
    const user = await this.db.user.findUnique({ where: { id: req.user.id }, select: { role: true, isEmailVerified: true } });
    if (!user?.isEmailVerified || !["CLIENT", "PROVIDER"].includes(user.role)) throw new ForbiddenException();
    const revokeHash = hash(dto.revokeSecret);
    await this.db.$transaction(async tx => {
      // On account changes atomic reassignment prevents routing subsequent notices to the former account.
      const old = await tx.pushDevice.findUnique({ where: { token: dto.token } });
      const same = old?.userId === req.user.id && !old.disabledAt && old.revokeHash === revokeHash;
      const fields = { userId: req.user.id, revokeHash, disabledAt: null, ...(!same ? { registeredAt: new Date() } : {}) };
      await tx.pushDevice.upsert({
        where: { token: dto.token }, create: { token: dto.token, ...fields }, update: fields,
      });
    });
    return { ok: true };
  }

  // A random per-installation secret permits retrying a logout revocation after JWT deletion.
  @Post("revoke")
  @HttpCode(200)
  @Header("Cache-Control", "no-store")
  async revoke(@Body() dto: PushDeviceDto) {
    await this.db.pushDevice.updateMany({ where: { token: dto.token, revokeHash: hash(dto.revokeSecret), disabledAt: null }, data: { disabledAt: new Date() } });
    return { ok: true };
  }
}
