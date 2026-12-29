import { Injectable, OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { MailService } from "./mail.service";

@Injectable()
export class WorkEmailWorker implements OnModuleInit, OnModuleDestroy {
  private timer?: ReturnType<typeof setInterval>;
  private busy = false;
  constructor(private readonly db: PrismaService, private readonly mail: MailService) {}
  onModuleInit() {
    this.timer = setInterval(() => void this.tick(), 10000);
    this.timer.unref?.();
    void this.tick();
  }
  onModuleDestroy() { if (this.timer) clearInterval(this.timer); }
  private async tick() {
    if (this.busy) return;
    this.busy = true;
    try {
      const now = new Date();
      const stale = new Date(now.getTime() - 120000);
      const eligible = { OR: [{ status: "PENDING", nextAttemptAt: { lte: now } }, { status: "SENDING", claimedAt: { lt: stale } }], attempts: { lt: 5 } };
      const rows = await this.db.workEmailNotice.findMany({ where: eligible, orderBy: { createdAt: "asc" }, take: 10 });
      for (const row of rows) {
        const claimedAt = new Date();
        const changed = await this.db.workEmailNotice.updateMany({
          where: { id: row.id, ...eligible },
          data: { status: "SENDING", claimedAt, attempts: { increment: 1 } },
        });
        if (!changed.count) continue;
        try {
          await this.mail.sendWorkAccepted(row.recipient, row.kind);
          // Keep deduplication key, remove recipient once no longer needed.
          await this.db.workEmailNotice.updateMany({ where: { id: row.id, status: "SENDING", claimedAt }, data: { status: "SENT", recipient: "" } });
        } catch {
          const terminal = row.attempts + 1 >= 5;
          await this.db.workEmailNotice.updateMany({ where: { id: row.id, status: "SENDING", claimedAt },
            data: { status: terminal ? "FAILED" : "PENDING", nextAttemptAt: new Date(Date.now() + 60000 * Math.pow(2, row.attempts)), ...(terminal ? { recipient: "" } : {}) } });
        }
      }
      await this.db.workEmailNotice.updateMany({ where: { status: "SENDING", claimedAt: { lt: stale }, attempts: { gte: 5 } }, data: { status: "FAILED", recipient: "" } });
    } catch {
      // A database outage must never stop the backend. Next tick retries.
    } finally { this.busy = false; }
  }
}
