// Never send private mission text, names, phone numbers or emails to the lock screen.
export function pushPayload(to: string, notificationId: string, data: unknown) {
  const kind = data && typeof data === "object" && "kind" in data ? data.kind : null;
  const title = kind === "PROVIDER_PROFILE_APPROVED" ? "DAYKARA – Profil validé"
    : kind === "MATCHING_MISSION_PUBLISHED" ? "DAYKARA – Nouvelle mission de votre métier"
    : kind === "MISSION_ACCEPTED" || kind === "CONTACT_REQUEST_ACCEPTED" ? "DAYKARA – Demande acceptée"
    : "DAYKARA – Nouvelle notification";
  // Generic body; details are checked using JWT in the app.
  return { to, title, body: "Ouvrez DAYKARA pour consulter cette notification.", data: { notificationId },
    channelId: "daykara", sound: "default", priority: "high", ttl: 3600 };
}
