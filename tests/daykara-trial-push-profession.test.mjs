import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { matchesProfession } from "../backend/src/notifications/work-notices.ts";
import { matchesProfession as matchesMobile } from "../mobile/src/services/profession-matching.ts";
import { pushPayload } from "../backend/src/notifications/push-payload.ts";

test("métiers: catégorie validée prioritaire, synonymes, pas de contournement par le titre", () => {
  const rows = [
    ["Plomberie", { category: "Développement", jobTitle: "Développeur" }, false],
    ["Plomberie", { category: "Développement", jobTitle: "Plombier" }, false],
    ["Plombier", { category: "Plomberie", jobTitle: "Plombier sanitaire" }, true],
    ["Electricité", { category: "Électricien", jobTitle: "Technicien" }, true],
    ["Vulcanisateur", { category: "Vulcanisation", jobTitle: "Technicien" }, true],
    ["Photographie", { category: "Autre", jobTitle: "Photographe" }, true],
    ["Autre", { category: "Développement", jobTitle: "Développeur" }, false],
    ["Graphisme", { category: "Développement", jobTitle: "Graphiste" }, false],
  ];
  for (const [category, provider, expected] of rows) {
    assert.equal(matchesProfession(category, provider), expected);
    assert.equal(matchesMobile(category, provider), expected);
  }
});

test("le serveur refuse au stade d’éligibilité et avant toute nouvelle attribution", () => {
  const code = readFileSync(new URL("../backend/src/missions/missions.service.ts", import.meta.url), "utf8");
  const eligibility = code.slice(code.indexOf("async getEligibility"), code.indexOf("private async missionClientContact"));
  const accept = code.slice(code.indexOf("async acceptMission"), code.indexOf("async completeMission"));
  assert.match(eligibility, /if \(!matchesProfession\(m.category, p\)\) throw new ForbiddenException/);
  assert.ok(accept.indexOf("!matchesProfession(m.category, p)") < accept.indexOf("await this.operations.reserveCommission"));
});
test("push Android : aucune donnée privée même en présence d'un texte sensible", () => {
  const data = { kind: "PROVIDER_PROFILE_APPROVED", message: "test@example.invalid 77112233", phone: "77112233", title: "Privé" };
  const payload = pushPayload("ExpoPushToken[example]", "n1", data);
  assert.match(payload.title, /Profil validé/);
  assert.deepEqual(payload.data, { notificationId: "n1" });
  assert.doesNotMatch(JSON.stringify(payload), /77112233|example.invalid|Privé/);
  assert.equal(payload.channelId, "daykara");
});
test("fiche admin : aucun ancien élément Gems", () => {
  const code = readFileSync(new URL("../admin/app/prestataires/[id]/page.tsx", import.meta.url), "utf8");
  assert.doesNotMatch(code, /\bGems?\b|gemBalance|grantAdminProviderGems/);
});
