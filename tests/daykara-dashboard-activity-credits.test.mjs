import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  DailyActivityTracker,
  activityDayKey,
  activityDays,
  summarizeDailyActivity,
} from "../backend/src/auth/daily-activity.ts";

const at = value => new Date(value);

test("un compte par jour UTC, sessions restaurées, pas d'administrateurs", async () => {
  const tracker = new DailyActivityTracker();
  const records = [];
  const write = async (...args) => { records.push(args); };
  const day = at("2026-12-30T23:59:59Z");
  await Promise.all(Array.from({ length: 8 }, () => tracker.record("user1", "CLIENT", write, day)));
  await tracker.record("user1", "CLIENT", write, day);
  await tracker.record("user2", "PROVIDER", write, day);
  await tracker.record("admin", "ADMIN", write, day);
  await tracker.record("visitor", "GUEST", write, day);
  await tracker.record("user1", "CLIENT", write, at("2026-12-31T00:00:00Z"));
  assert.deepEqual(records, [
    ["2026-12-30", "user1", "CLIENT"],
    ["2026-12-30", "user2", "PROVIDER"],
    ["2026-12-31", "user1", "CLIENT"],
  ]);
});

test("une écriture échouée reste retentable", async () => {
  const tracker = new DailyActivityTracker();
  const day = at("2026-12-30T12:00:00Z");
  let attempts = 0;
  const write = async () => { if (++attempts === 1) throw Error("database unavailable"); };
  await assert.rejects(tracker.record("user1", "CLIENT", write, day));
  await tracker.record("user1", "CLIENT", write, day);
  await tracker.record("user1", "CLIENT", write, day);
  assert.equal(attempts, 2);
});

test("les dates UTC couvrent les changements de mois, et les jours vides valent zéro", () => {
  assert.equal(activityDayKey(at("2027-01-01T00:00:00+01:00")), "2026-12-31");
  const days = activityDays("2027-01-01", 3);
  assert.deepEqual(days, ["2026-12-30", "2026-12-31", "2027-01-01"]);
  const rows = summarizeDailyActivity(days, [
    { day: "2026-12-31", role: "CLIENT", count: 2 },
    { day: "2026-12-31", role: "PROVIDER", count: 1 },
    { day: "2026-12-31", role: "ADMIN", count: 99 },
    { day: "2026-12-29", role: "CLIENT", count: 5 },
  ]);
  assert.deepEqual(rows.map(({ total, clients, providers }) => [total, clients, providers]), [[0,0,0], [3,2,1], [0,0,0]]);
});

// Test the actual read-only SQL in a small SQLite fixture, removing the
// PostgreSQL-only integer casts; the production SQL is executed by PostgreSQL.
test("crédits administratifs agrégés par portefeuille, sans inclure mobile money ni débit", () => {
  const source = readFileSync(new URL("../backend/src/admin/admin-wallets.service.ts", import.meta.url), "utf8");
  const start = source.indexOf("async getAdminCreditBeneficiaries(");
  const end = source.indexOf("async findAll(", start);
  const method = source.slice(start, end);
  assert.match(method, /await this\.ensureAdmin\(adminId\)/);
  const sql = [...method.matchAll(/`([\s\S]*?)`/g)].map(match => match[1]
    .replace(/::(?:bigint|int)/g, "").replace(/\$\{pagination\.limit\}/g, "?").replace(/\$\{pagination\.skip\}/g, "?"));
  assert.equal(sql.length, 2);
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE "User" ("id" TEXT PRIMARY KEY, "fullName" TEXT);
      CREATE TABLE "ProviderProfile" ("id" TEXT PRIMARY KEY, "userId" TEXT, "jobTitle" TEXT);
      CREATE TABLE "ProviderWallet" ("id" TEXT PRIMARY KEY, "providerId" TEXT UNIQUE);
      CREATE TABLE "WalletTransaction" ("walletId" TEXT, "amount" INTEGER, "createdAt" TEXT, "type" TEXT);
      INSERT INTO "User" VALUES ('u1','Alpha'),('u2','Beta'),('u3','Gamma');
      INSERT INTO "ProviderProfile" VALUES ('p1','u1','Plombier'),('p2','u2','Electricien'),('p3','u3','Developpeur');
      INSERT INTO "ProviderWallet" VALUES ('w1','p1'),('w2','p2'),('w3','p3');
      INSERT INTO "WalletTransaction" VALUES
        ('w1',2000,'2026-12-29 10:00','ADMIN_CREDIT'),
        ('w1',3000,'2026-12-30 10:00','ADMIN_CREDIT'),
        ('w2',1000,'2026-12-30 11:00','ADMIN_CREDIT'),
        ('w1',8000,'2026-12-30 12:00','RECHARGE'),
        ('w1',-500,'2026-12-30 13:00','ADMIN_DEBIT'),
        ('w3',1000,'2026-12-30 10:00','RECHARGE');
    `);
    const summary = db.prepare(sql[0]).get();
    assert.equal(summary.totalCredited, 6000);
    assert.equal(summary.operationsCount, 3);
    assert.equal(summary.beneficiariesCount, 2);
    const first = db.prepare(sql[1]).all(1, 0);
    const second = db.prepare(sql[1]).all(1, 1);
    assert.equal(first[0].providerId, "p2");
    assert.equal(first[0].totalCredited, 1000);
    assert.equal(second[0].providerId, "p1");
    assert.equal(second[0].totalCredited, 5000);
    assert.equal(second[0].creditsCount, 2);
    assert.equal(db.prepare(sql[1]).all(1, 2).length, 0);
    db.exec('DELETE FROM "WalletTransaction"');
    assert.equal(db.prepare(sql[0]).get().totalCredited, 0);
    assert.equal(db.prepare(sql[1]).all(10, 0).length, 0);
  } finally { db.close(); }
});
