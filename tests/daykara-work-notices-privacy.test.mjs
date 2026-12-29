import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { protectMissionText, missionContactError, mergePrivateWorkText, PRIVATE_CONTACT_MARKER } from "../backend/src/missions/mission-contact-policy.ts";
import { matchesProfession, notifyMatchingProviders, notifyWorkAccepted } from "../backend/src/notifications/work-notices.ts";

const cases = [
  { title: "Plombier", description: "Réparer la fuite, téléphone 76 25 18 90" },
  { description: "Écrivez à client@example.invalid pour la demande" },
  { description: "Nom [at] exemple [dot] com" },
  { title: "٧٦٢٥١٨٩٠" },
  { title: "76 25", description: "18 90" },
  { description: "sept six deux cinq un huit neuf zéro" },
  { description: "WhatsApp : pseudo123" },
  { description: "https://wa.me/22376251890" },
];
for (const fields of cases) test("masquage et conservation de l'original", () => {
  const { publicText, original } = protectMissionText(fields);
  assert.ok(original);
  assert.equal(missionContactError(publicText), null);
  assert.ok(Object.values(publicText).some(s => s.includes(PRIVATE_CONTACT_MARKER)));
  for (const key of Object.keys(original)) assert.equal(original[key], fields[key]);
});
test("conserve les informations normales", () => {
  const fields = { title: "Plomberie", description: "Réparer 2 robinets le 29/12/2026, budget 15 000 FCFA." };
  assert.deepEqual(protectMissionText(fields), { publicText: fields, original: null });
});
test("une modification sans rapport conserve les coordonnées privées", () => {
  const value = { title: "Plombier", description: "Contact 76 25 18 90", city: "Bamako" };
  const { publicText, original } = protectMissionText(value);
  const merged = mergePrivateWorkText(publicText, original, { city: "Sikasso", description: publicText.description });
  assert.equal(merged.description, value.description);
  assert.equal(merged.city, "Sikasso");
  assert.deepEqual(protectMissionText(merged).original, original);
});
test("catégories et variantes métiers", () => {
  assert.ok(matchesProfession("Électricité", { category: "Autre", jobTitle: "Électricien bâtiment" }));
  assert.ok(matchesProfession("Vulcanisateur", { category: "Vulcanisation", jobTitle: "Réparateur" }));
  assert.ok(matchesProfession("Photographie", { category: "Photographe", jobTitle: "Photo" }));
  assert.ok(!matchesProfession("Plomberie", { category: "Électricité", jobTitle: "Électricien" }));
  assert.ok(!matchesProfession("Autre", { category: "Autre", jobTitle: "Autre" }));
});
test("notifications de métier : uniquement profils approuvés, dédupliqués et sans coordonnées", async () => {
  const writes = [];
  const tx = {
    providerProfile: { async findMany({ where }) {
      assert.equal(where.verificationStatus, "APPROVED");
      assert.equal(where.isVerified, true);
      assert.equal(where.isHidden, false);
      assert.equal(where.user.role, "PROVIDER");
      return [{ userId: "p1", category: "Électricité", jobTitle: "Electricien" }, { userId: "p1", category: "Électricité", jobTitle: "Electricien" }, { userId: "p2", category: "Plomberie", jobTitle: "Plombier" }];
    } },
    notification: { async createMany({ data }) { writes.push(...data); } },
  };
  await notifyMatchingProviders(tx, { id: "mission", category: "Électricité" });
  assert.equal(writes.length, 1);
  assert.equal(writes[0].userId, "p1");
  assert.deepEqual(writes[0].data, { kind: "MATCHING_MISSION_PUBLISHED", missionId: "mission" });
});
test("acceptation : client connecté ou email invité ou suivi privé", async () => {
  const notices = [], mails = [];
  const tx = { notification: { async create({ data }) { notices.push(data); } }, workEmailNotice: { async upsert(v) { mails.push(v); } } };
  await notifyWorkAccepted(tx, { clientId: "client", missionId: "m1" });
  await notifyWorkAccepted(tx, { clientId: null, guestEmail: "client@example.invalid", contactRequestId: "d1" });
  await notifyWorkAccepted(tx, { clientId: null, missionId: "m2" });
  assert.equal(notices.length, 1);
  assert.equal(notices[0].userId, "client");
  assert.equal(mails.length, 1);
  assert.equal(mails[0].create.eventKey, "CONTACT_REQUEST_ACCEPTED:d1");
});
test("le suivi invité utilise un jeton privé et exige une mission attribuée", () => {
  const s = readFileSync(new URL("../backend/src/missions/missions.service.ts", import.meta.url), "utf8");
  assert.match(s, /randomBytes\(32\)/);
  assert.match(s, /createHash\("sha256"\)/);
  assert.match(s, /where: \{ missionId, trackingHash: this.guestTokenHash\(token\) \}/);
  assert.match(s, /guest\.mission\.status !== MissionStatus\.IN_PROGRESS \|\| !guest\.mission\.assignedProvider/);
  assert.match(s, /where: \{ missionId, trackingHash, phone: null, email: null, otherContact: null/);
});
