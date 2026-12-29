import type { Prisma } from "@prisma/client";

export async function notifyWork(tx: Prisma.TransactionClient, userId: string, kind: string,
  title: string, message: string, data: { missionId?: string; contactRequestId?: string }) {
  await tx.notification.create({ data: { userId, type: "GENERAL", title, message, data: { kind, ...data } } });
}

export async function notifyWorkAccepted(tx: Prisma.TransactionClient, input: {
  clientId: string | null; guestEmail?: string | null; missionId?: string; contactRequestId?: string;
}) {
  const { clientId, guestEmail, missionId, contactRequestId } = input;
  const kind = missionId ? "MISSION_ACCEPTED" : "CONTACT_REQUEST_ACCEPTED";
  if (clientId) await notifyWork(tx, clientId, kind, "Votre mission a été acceptée",
    "Un prestataire a accepté votre demande. Consultez vos missions pour suivre la prestation.",
    missionId ? { missionId } : { contactRequestId });
  else if (guestEmail) await tx.workEmailNotice.upsert({
    where: { eventKey: kind + ":" + (missionId ?? contactRequestId) },
    update: {},
    create: { eventKey: kind + ":" + (missionId ?? contactRequestId), kind, recipient: guestEmail },
  });
}

const categoryGroups = [
  ["electricite", "electricien", "electricienne"],
  ["plomberie", "plombier", "plombiere"],
  ["maconnerie", "macon", "maconne"],
  ["menuiserie", "menuisier", "menuisiere"],
  ["mecanique", "mecanicien", "mecanicienne"],
  ["vulcanisateur", "vulcanisation", "pneumatique", "reparation pneu"],
  ["photographie", "photographe"],
  ["developpement", "developpeur", "developpeuse", "programmation"],
  ["graphisme", "graphiste"],
  ["peinture", "peintre"], ["nettoyage", "agent de nettoyage"],
  ["climatisation", "climaticien"], ["jardinage", "jardinier"], ["transport", "transporteur"],
  ["couture", "couturier", "couturiere"], ["demenagement", "demenageur"],
];
function normalized(value: string) {
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function categoryKey(value: string) {
  const norm = normalized(value);
  const group = categoryGroups.find(items => items.some(item => norm === item || norm.startsWith(item + " ")));
  return group?.[0] ?? norm;
}
export function matchesProfession(category: string, provider: { category: string; jobTitle: string }) {
  const key = categoryKey(category);
  if (!key || ["autre", "autres", "services", "coordonnees masquees"].includes(key)) return false;
  // La catégorie professionnelle validée prévaut sur le titre libre.
  // Les anciennes fiches génériques utilisent le métier validé comme repli.
  const approvedCategory = categoryKey(provider.category);
  if (approvedCategory && !["autre", "autres", "services"].includes(approvedCategory)) return approvedCategory === key;
  return categoryKey(provider.jobTitle) === key;
}
export async function notifyMatchingProviders(tx: Prisma.TransactionClient, mission: { id: string; category: string }) {
  // A category match does not grant eligibility: wallet/active-work checks remain in accept.
  if (!mission.category || mission.category.includes("[Coordonnées masquées]")) return;
  const providers = await tx.providerProfile.findMany({
    where: { verificationStatus: "APPROVED", isVerified: true, isHidden: false, user: { role: "PROVIDER", isEmailVerified: true } },
    select: { userId: true, category: true, jobTitle: true },
  });
  const ids = [...new Set(providers.filter(p => matchesProfession(mission.category, p)).map(p => p.userId))];
  for (let offset = 0; offset < ids.length; offset += 500) {
    await tx.notification.createMany({ data: ids.slice(offset, offset + 500).map(userId => ({
      userId, type: "GENERAL" as const, title: "Nouvelle mission de votre métier",
      message: "Une nouvelle mission correspondant à votre activité a été publiée. Consultez les missions disponibles.",
      data: { kind: "MATCHING_MISSION_PUBLISHED", missionId: mission.id },
    })) });
  }
}
