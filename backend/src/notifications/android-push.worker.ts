import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { pushPayload } from "./push-payload";

type ExpoResult = { status?: string; id?: string; details?: { error?: string } };
@Injectable()
export class AndroidPushWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  private readonly logger = new Logger(AndroidPushWorker.name);
  constructor(private readonly db: PrismaService) {}
  onModuleInit() {
    if (process.env.DAYKARA_ANDROID_PUSH_ENABLED !== "true") return;
    this.timer = setInterval(() => void this.tick(), 15000);
    this.timer.unref?.();
    void this.tick();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  private async expo<T>(path: string, body: unknown): Promise<T> {
    const access = process.env.DAYKARA_EXPO_PUSH_ACCESS_TOKEN;
    const response = await fetch("https://exp.host/--/api/v2/push/" + path, {
      method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json",
        ...(access ? { Authorization: "Bearer " + access } : {}) },
      body: JSON.stringify(body), signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error("Expo HTTP " + response.status);
    return await response.json() as T;
  }

  private async queue() {
    const rows = await this.db.notification.findMany({ where: { pushQueuedAt: null }, orderBy: { createdAt: "asc" }, take: 100,
      select: { id: true, userId: true, createdAt: true, readAt: true } });
    for (const row of rows) await this.db.$transaction(async tx => {
      const changed = await tx.notification.updateMany({ where: { id: row.id, pushQueuedAt: null }, data: { pushQueuedAt: new Date() } });
      if (!changed.count || row.readAt || Date.now() - row.createdAt.getTime() > 3600000) return;
      const devices = await tx.pushDevice.findMany({ where: { userId: row.userId, disabledAt: null, registeredAt: { lte: row.createdAt } }, select: { id: true } });
      if (devices.length) await tx.pushDelivery.createMany({ data: devices.map(device => ({ notificationId: row.id, deviceId: device.id })), skipDuplicates: true });
    });
  }
  private async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.queue();
      const now = new Date(), stale = new Date(Date.now() - 120000);
      const eligible = { OR: [{ status: "PENDING", nextAttemptAt: { lte: now } }, { status: "SENDING", claimedAt: { lt: stale } }], attempts: { lt: 5 } };
      const pending = await this.db.pushDelivery.findMany({ where: eligible, take: 20, orderBy: { createdAt: "asc" } });
      for (const row of pending) {
        const claimedAt = new Date();
        const claim = await this.db.pushDelivery.updateMany({ where: { id: row.id, ...eligible }, data: { status: "SENDING", claimedAt, attempts: { increment: 1 } } });
        if (!claim.count) continue;
        const finish = (status: string, ticketId?: string, delay = 0) => this.db.pushDelivery.updateMany({
          where: { id: row.id, status: "SENDING", claimedAt },
          data: { status, ...(ticketId ? { ticketId } : {}), nextAttemptAt: new Date(Date.now() + delay) },
        });
        try {
          const delivery = await this.db.pushDelivery.findUnique({ where: { id: row.id }, include: { device: true, notification: true } });
          if (!delivery) continue;
          const { device, notification } = delivery;
          if (device.disabledAt || device.userId !== notification.userId || device.registeredAt > notification.createdAt || notification.readAt || Date.now() - notification.createdAt.getTime() > 3600000) {
            await finish("SKIPPED"); continue;
          }
          const output = await this.expo<{ data: ExpoResult | ExpoResult[] }>("send", pushPayload(device.token, notification.id, notification.data));
          const result = Array.isArray(output.data) ? output.data[0] : output.data;
          if (result?.status === "ok" && result.id) await finish("TICKET", result.id, 15 * 60000);
          else if (result?.details?.error === "DeviceNotRegistered") {
            await this.db.pushDevice.updateMany({ where: { id: device.id, userId: device.userId, registeredAt: device.registeredAt }, data: { disabledAt: new Date() } });
            await finish("FAILED");
          } else if (result?.details?.error === "MessageRateExceeded") throw new Error("Rate limit");
          else { this.logger.warn("Notification Android refusée par Expo."); await finish("FAILED"); }
        } catch { await finish(row.attempts + 1 >= 5 ? "FAILED" : "PENDING", undefined, 60000 * 2 ** row.attempts); }
      }
      await this.db.pushDelivery.updateMany({ where: { status: "SENDING", claimedAt: { lt: stale }, attempts: { gte: 5 } }, data: { status: "FAILED" } });
      await this.receipts();
    } catch { this.logger.warn("Traitement des notifications Android momentanément indisponible."); }
    finally { this.busy = false; }
  }
  private async receipts() {
    const rows = await this.db.pushDelivery.findMany({ where: { status: "TICKET", ticketId: { not: null }, nextAttemptAt: { lte: new Date() } },
      include: { device: true, notification: { select: { createdAt: true, userId: true } } }, take: 100 });
    const recent = rows.filter(row => Date.now() - row.createdAt.getTime() < 23 * 3600000);
    const expired = rows.filter(row => !recent.includes(row));
    if (expired.length) await this.db.pushDelivery.updateMany({ where: { id: { in: expired.map(row => row.id) }, status: "TICKET" }, data: { status: "UNCONFIRMED" } });
    if (!recent.length) return;
    const output = await this.expo<{ data: Record<string, ExpoResult> }>("getReceipts", { ids: recent.map(row => row.ticketId!) });
    for (const row of recent) {
      const receipt = output.data?.[row.ticketId!];
      if (receipt?.details?.error === "DeviceNotRegistered" && row.device.userId === row.notification.userId && row.device.registeredAt <= row.notification.createdAt)
        await this.db.pushDevice.updateMany({ where: { id: row.deviceId, userId: row.device.userId, registeredAt: row.device.registeredAt }, data: { disabledAt: new Date() } });
      await this.db.pushDelivery.updateMany({ where: { id: row.id, status: "TICKET" },
        data: receipt ? { status: receipt.status === "ok" ? "SENT" : "FAILED" } : { nextAttemptAt: new Date(Date.now() + 10 * 60000) } });
    }
  }
}
