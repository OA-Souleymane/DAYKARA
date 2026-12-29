// Run after prisma migrate deploy and npm run build, with API stopped.
const fs = require("node:fs");
const path = require("node:path");
const dotenv = require("dotenv");
const { PrismaPg } = require("@prisma/adapter-pg");
const { PrismaClient } = require("@prisma/client");
const { protectMissionText, missionContactError } = require("../dist/src/missions/mission-contact-policy.js");
const config = dotenv.parse(fs.readFileSync(path.join(__dirname, "../.env")));
if (!config.DATABASE_URL) throw new Error("DATABASE_URL manquante");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: config.DATABASE_URL }) });
const apply = process.argv.includes("--apply");
async function scan(delegate, isMission) {
  let cursor;
  let scanned = 0, protectedCount = 0, alreadyPrivate = 0;
  for (;;) {
    const rows = await delegate.findMany({
      where: cursor ? { id: { gt: cursor } } : {},
      orderBy: { id: "asc" }, take: 100,
      select: { id: true, title: true, description: true, city: true, district: true, ...(isMission ? { category: true } : {}), privateText: { select: { id: true } } },
    });
    if (!rows.length) break;
    for (const { id, privateText, ...fields } of rows) {
      scanned++;
      if (privateText) {
        if (missionContactError(fields)) throw new Error("Une publication déjà traitée contient encore des coordonnées; vérification manuelle nécessaire.");
        alreadyPrivate++;
        continue;
      }
      const { publicText, original } = protectMissionText(fields);
      if (!original) continue;
      protectedCount++;
      if (apply) await delegate.update({ where: { id }, data: { ...publicText, privateText: { create: { original } } } });
    }
    cursor = rows.at(-1).id;
  }
  console.log({ scanned, protectedCount, alreadyPrivate, apply });
}
async function main() {
  console.log("Missions :");
  await scan(db.mission, true);
  console.log("Demandes directes :");
  await scan(db.contactRequest, false);
}
main().catch(() => { console.error("Échec du masquage. Ne redémarrez pas le service avant vérification."); process.exitCode = 1; }).finally(() => db.$disconnect());
