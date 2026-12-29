import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { missionContactError } from "../backend/src/missions/mission-contact-policy.ts";
import { missionContactError as mobile } from "../mobile/src/services/mission-contact-policy.ts";
import { notifyProfileSubmitted, notifyProfileDecision } from "../backend/src/providers/profile-notifications.ts";

const deny = [
  { title: "Plombier 76 25 18 90" },
  { description: "+223 (76) 25-18.90" },
  { title: "٧٦٢٥١٨٩٠" },
  { title: "７６２５１８９０" },
  { description: "7\u200b6251890" },
  { description: "7️⃣6️⃣2️⃣5️⃣1️⃣8️⃣9️⃣0️⃣" },
  { description: "sept six deux cinq un huit neuf zéro" },
  { description: "soixante-seize vingt-cinq dix-huit quatre-vingt-dix" },
  { description: "76x25x18x90" },
  { title: "76 25", description: "18 90 Plomberie" },
  { description: "nom@example.invalid" },
  { description: "nom [at] exemple [dot] com" },
  { description: "nom at exemple point com" },
  { description: "nom chez exemple point com" },
  { description: "nom arobase exemple point com" },
  { description: "wa.me/22376251890" },
  { description: "https://exemple.invalid" },
  { description: "Contactez-moi sur WhatsApp" },
  { description: "@monpseudo" },
  { district: "Quartier 76251890" },
  { description: "tel : 12/12/2026" },
];
const allow = [
  { title: "Plombier", description: "Réparer 3 prises et 2 lampes" },
  { description: "Budget de 15 000 FCFA pour une porte de 2 m." },
  { description: "Budget de 10 000 000 FCFA." },
  { description: "Installation le 29/12/2026 à 9h" },
  { description: "Livraison le 2026-12-29." },
  { description: "Photographie événementielle pour 100 personnes" },
  { description: "Réparer Windows 11 et Office 365" },
  { description: "I will arrive at the building" },
  { description: "Formation à l'application WhatsApp Business" },
  { description: "Réaliser une vidéo pour Instagram" },
  { description: "Faire un point net sur le prix." },
  // The guest fields are private and not scanned.
  { title: "Peinture", description: "Repeindre une chambre entière.", guestPhone: "76251890", guestEmail: "nom@example.invalid" },
];
for (const [i, fields] of deny.entries()) test(`refuse les coordonnées n°${i + 1}`, () => {
  const msg = missionContactError(fields);
  assert.ok(msg);
  assert.equal(mobile(fields), msg);
  assert.ok(!msg.includes("76251890"));
});
for (const [i, fields] of allow.entries()) test(`accepte le contenu normal n°${i + 1}`, () => {
  assert.equal(missionContactError(fields), null);
  assert.equal(mobile(fields), null);
});
test("la copie mobile est identique au détecteur serveur", () => {
  assert.equal(readFileSync(new URL("../backend/src/missions/mission-contact-policy.ts", import.meta.url), "utf8"),
    readFileSync(new URL("../mobile/src/services/mission-contact-policy.ts", import.meta.url), "utf8"));
});

function mockTransaction(admins) {
  const writes = [];
  const emails = [];
  const tx = {
    user: { async findUnique() { return { email: "provider@example.test", isEmailVerified: true, role: "PROVIDER" }; }, async findMany(options) {
      assert.equal(options.where.role, "ADMIN");
      assert.equal(options.where.adminEnabled, true);
      assert.equal(options.where.isEmailVerified, true);
      assert.equal(options.select.adminRoles.where.role.isActive, true);
      return admins;
    } },
    workEmailNotice: { async upsert({ create }) { emails.push(create); } },
    notification: {
      async create({ data }) { writes.push(data); return { id: "notice-" + writes.length }; },
      async createMany({ data }) { writes.push(...data); },
    },
  };
  return { tx, writes, emails };
}
const membership = (code, permissions = []) => ({
  role: { code, permissions: permissions.map(code => ({ permission: { code } })) },
});
test("soumission : notification du prestataire et seulement des admins habilités", async () => {
  const { tx, writes } = mockTransaction([
    { id: "super", adminRoles: [membership("SUPER_ADMIN")] },
    { id: "reviewer", adminRoles: [membership("REVIEWER", ["providers.read", "providers.verify", "wallets.read"])] },
    { id: "other", adminRoles: [membership("READ_ONLY", ["providers.read"])] },
  ]);
  await notifyProfileSubmitted(tx, { id: "profile1", userId: "provider1" });
  assert.deepEqual(writes.map(w => w.userId), ["provider1", "super", "reviewer"]);
  assert.equal(writes[0].data.kind, "PROVIDER_PROFILE_SUBMITTED");
  assert.equal(writes[1].data.kind, "PROVIDER_PROFILE_REVIEW");
  assert.ok(writes.every(w => w.type === "GENERAL"));
});
test("décisions : validation et refus avec motif uniquement adressés au prestataire", async () => {
  const { tx, writes, emails } = mockTransaction([]);
  await notifyProfileDecision(tx, { id: "p", userId: "provider" }, true);
  await notifyProfileDecision(tx, { id: "p", userId: "provider" }, false, "Précisez votre métier.");
  assert.deepEqual(writes.map(w => w.userId), ["provider", "provider"]);
  assert.equal(writes[0].data.kind, "PROVIDER_PROFILE_APPROVED");
  assert.equal(writes[1].data.kind, "PROVIDER_PROFILE_REJECTED");
  assert.match(writes[1].message, /Précisez votre métier/);
  assert.deepEqual(emails, [{ eventKey: "PROVIDER_PROFILE_APPROVED:notice-1", kind: "PROVIDER_PROFILE_APPROVED", recipient: "provider@example.test" }]);
});
test("les trois chemins d’écriture des missions utilisent le masquage serveur", () => {
  const code = readFileSync(new URL("../backend/src/missions/missions.service.ts", import.meta.url), "utf8");
  assert.equal((code.match(/= protectMissionText\(/g) || []).length, 3);
  assert.match(code, /mergePrivateWorkText\(/);
});
