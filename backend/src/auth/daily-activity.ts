export type ActivityRole = "CLIENT" | "PROVIDER";
export type ActivityDay = {
  day: string;
  clients: number;
  providers: number;
  total: number;
};
export type ActivityRow = { day: string; role: string; count: number };

// Mali uses UTC year-round; do not use the server's or browser's local timezone.
export function activityDayKey(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function activityDays(today: string, count = 30): string[] {
  const last = Date.parse(today + "T00:00:00.000Z");
  return Array.from({ length: count }, (_, index) =>
    activityDayKey(new Date(last - (count - 1 - index) * 86400000)),
  );
}

export function summarizeDailyActivity(days: string[], rows: ActivityRow[]): ActivityDay[] {
  const byDay = new Map(days.map(day => [day, { day, clients: 0, providers: 0, total: 0 }]));
  for (const row of rows) {
    const target = byDay.get(row.day);
    if (!target) continue;
    if (row.role === "CLIENT") target.clients += row.count;
    else if (row.role === "PROVIDER") target.providers += row.count;
    target.total = target.clients + target.providers;
  }
  return Array.from(byDay.values());
}

// The database primary key remains the authority (also across restarts and replicas).
// Cache only successful writes, only for the current day, with bounded memory.
export class DailyActivityTracker {
  private day = "";
  private entries = new Set<string>();
  private pending = new Map<string, Promise<void>>();

  async record(
    userId: string,
    role: string,
    write: (day: string, userId: string, role: ActivityRole) => Promise<unknown>,
    now = new Date(),
  ): Promise<void> {
    if (role !== "CLIENT" && role !== "PROVIDER") return;
    const day = activityDayKey(now);
    if (this.day !== day) {
      this.day = day;
      this.entries.clear();
      this.pending.clear();
    }
    if (this.entries.has(userId)) return;
    const existing = this.pending.get(userId);
    if (existing) return existing;
    const task = Promise.resolve().then(() => write(day, userId, role)).then(() => {
      if (this.day === day && this.entries.size < 20000) this.entries.add(userId);
    });
    if (this.pending.size < 20000) this.pending.set(userId, task);
    try {
      await task;
    } finally {
      if (this.pending.get(userId) === task) this.pending.delete(userId);
    }
  }
}
