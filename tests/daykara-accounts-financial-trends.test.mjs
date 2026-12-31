import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { summarizeFinancialDays } from "../backend/src/admin/financial-trends.ts";
import { activityDays } from "../backend/src/auth/daily-activity.ts";

test("historique financier : catégories séparées, signes exacts, jours vides", () => {
  const days = activityDays("2027-01-01", 3);
  const rows = summarizeFinancialDays(days, [
    { day: "2026-12-31", type: "RECHARGE", amount: 20000n, count: 2 },
    { day: "2026-12-31", type: "COMMISSION", amount: -1500n, count: 1 },
    { day: "2026-12-31", type: "ADMIN_CREDIT", amount: 3000n, count: 1 },
    { day: "2026-12-31", type: "ADMIN_DEBIT", amount: -500n, count: 1 },
    { day: "2026-12-31", type: "REFUND", amount: 200n, count: 1 },
    { day: "2026-12-29", type: "RECHARGE", amount: 99999n, count: 1 },
    { day: "2026-12-31", type: "PENDING", amount: 4000n, count: 1 },
  ]);
  assert.equal(rows.length, 3);
  assert.deepEqual(rows[1], { day: "2026-12-31", recharges: 20000, commissions: 1500, adminCredits: 3000, adminDebits: 500, refunds: 200, operations: 6 });
  assert.deepEqual(rows[0], { day: "2026-12-30", recharges: 0, commissions: 0, adminCredits: 0, adminDebits: 0, refunds: 0, operations: 0 });
  assert.equal(rows[2].operations, 0);
});

test("visibilité : contrôle du profil et seuil financier configurable, y compris zéro", () => {
  const source = readFileSync(new URL("../backend/src/admin/admin-dashboard.service.ts", import.meta.url), "utf8");
  const sql = source.match(/SELECT COUNT\(\*\)::int AS "count"\s+FROM "ProviderProfile"[\s\S]+?(?=`)/)[0]
    .replace(/::int/g, "").replace("GREATEST(", "MAX(");
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE "User" ("id" TEXT PRIMARY KEY, "role" TEXT);
      CREATE TABLE "ProviderProfile" ("id" TEXT PRIMARY KEY, "userId" TEXT, "isVerified" INT, "isHidden" INT, "verificationStatus" TEXT);
      CREATE TABLE "ProviderWallet" ("providerId" TEXT PRIMARY KEY, "balance" INTEGER, "reservedBalance" INTEGER);
      CREATE TABLE "PlatformSettings" ("id" TEXT PRIMARY KEY, "minimumWalletBalance" INT);
      INSERT INTO "User" VALUES ('a','PROVIDER'),('b','PROVIDER'),('c','PROVIDER'),('d','PROVIDER'),('e','PROVIDER'),('f','CLIENT'),('g','PROVIDER'),('h','PROVIDER');
      INSERT INTO "ProviderProfile" VALUES ('a','a',1,0,'APPROVED'),('b','b',1,0,'APPROVED'),('c','c',1,1,'APPROVED'),('d','d',1,0,'PENDING'),('e','e',1,0,'APPROVED'),('f','f',1,0,'APPROVED'),('g','g',1,0,'APPROVED'),('h','h',0,0,'APPROVED');
      INSERT INTO "ProviderWallet" VALUES ('a',0,0),('b',3000,1000),('c',5000,0),('d',5000,0),('e',500,600),('f',5000,0),('h',5000,0);
      INSERT INTO "PlatformSettings" VALUES ('global',0);
    `);
    assert.equal(db.prepare(sql).get().count, 2);
    db.exec('UPDATE "PlatformSettings" SET "minimumWalletBalance"=2000');
    assert.equal(db.prepare(sql).get().count, 1);
    db.exec('UPDATE "PlatformSettings" SET "minimumWalletBalance"=2001');
    assert.equal(db.prepare(sql).get().count, 0);
    db.exec('DELETE FROM "PlatformSettings"');
    assert.equal(db.prepare(sql).get().count, 1);
  } finally { db.close(); }
});

test("la requête financière agrège les lignes existantes par date et type, sans débordement de période", () => {
  const source = readFileSync(new URL("../backend/src/admin/admin-wallets.service.ts", import.meta.url), "utf8");
  // SQLite fixture: translate PostgreSQL-specific date and cast syntax only.
  const sql = source.match(/SELECT to_char\("createdAt", 'YYYY-MM-DD'\) AS "day"[\s\S]+?FROM "WalletTransaction"[\s\S]*?ORDER BY 1, 2/)[0]
    .replace('to_char("createdAt", \'YYYY-MM-DD\')', 'date("createdAt")')
    .replace(/::(?:text|bigint|int)/g, "")
    .replace('${days[0]}::date', '?')
    .replace("(${today}::date + INTERVAL '1 day')", "date(?, '+1 day')");
  const db = new DatabaseSync(":memory:");
  try {
    db.exec(`
      CREATE TABLE "WalletTransaction" ("createdAt" TEXT, "type" TEXT, "amount" INTEGER);
      INSERT INTO "WalletTransaction" VALUES
        ('2026-12-29 23:59:59','RECHARGE',99999),
        ('2026-12-30 00:00:00','RECHARGE',5000),
        ('2026-12-31 08:00:00','ADMIN_CREDIT',1000),
        ('2026-12-31 09:00:00','ADMIN_CREDIT',500),
        ('2026-12-31 10:00:00','COMMISSION',-300),
        ('2027-01-01 00:00:00','ADMIN_CREDIT',99999);
    `);
    const rows = db.prepare(sql).all("2026-12-30", "2026-12-31");
    assert.equal(rows.length, 3);
    assert.deepEqual(summarizeFinancialDays(["2026-12-30","2026-12-31"], rows), [
      { day:"2026-12-30", recharges:5000, commissions:0, adminCredits:0, adminDebits:0, refunds:0, operations:1 },
      { day:"2026-12-31", recharges:0, commissions:300, adminCredits:1500, adminDebits:0, refunds:0, operations:3 },
    ]);
  } finally { db.close(); }
});
