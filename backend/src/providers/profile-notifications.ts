import type { Prisma } from "@prisma/client";

export async function notifyProfileSubmitted(
  tx: Prisma.TransactionClient, profile: { id: string; userId: string },
) {
  // A notification is persisted in the same transaction as the profile.
  // No email, phone, or other private profile data is included in admin notices.
  await tx.notification.create({
    data: {
      userId: profile.userId, type: "GENERAL",
      title: "Profil transmis à DAYKARA",
      message: "Votre profil professionnel est complet et en attente de validation. Vous serez informé de la décision.",
      data: { kind: "PROVIDER_PROFILE_SUBMITTED", providerId: profile.id },
    },
  });
  const admins = await tx.user.findMany({
    where: { role: "ADMIN", adminEnabled: true, isEmailVerified: true,
      adminRoles: { some: { role: { isActive: true, ...(process.env.DAYKARA_ENABLE_SECONDARY_ADMINS === "true" ? {} : { code: "SUPER_ADMIN" }) } } },
    },
    select: { id: true, adminRoles: { where: { role: { isActive: true } }, select: {
      role: { select: { code: true, permissions: { select: { permission: { select: { code: true } } } } } },
    } } },
  });
  const recipients = admins.filter(admin => {
    const roles = admin.adminRoles.map(m => m.role);
    const permissions = new Set(roles.flatMap(role => role.permissions.map(p => p.permission.code)));
    return roles.some(role => role.code === "SUPER_ADMIN") ||
      ["providers.read", "providers.verify", "wallets.read"].every(code => permissions.has(code));
  });
  if (recipients.length) await tx.notification.createMany({
    data: recipients.map(admin => ({
      userId: admin.id, type: "GENERAL" as const,
      title: "Profil prestataire à valider",
      message: "Un prestataire a soumis un profil professionnel complet. Consultez les prestataires en attente.",
      data: { kind: "PROVIDER_PROFILE_REVIEW", providerId: profile.id },
    })),
  });
}

export async function notifyProfileDecision(
  tx: Prisma.TransactionClient, profile: { id: string; userId: string },
  approved: boolean, reason?: string,
) {
  const notification = await tx.notification.create({ data: {
    userId: profile.userId, type: "GENERAL",
    title: approved ? "Profil validé" : "Profil à corriger",
    message: approved
      ? "Votre profil a été validé par DAYKARA. Vous pouvez accéder aux prestations sous réserve des autres conditions d’éligibilité."
      : `Votre profil n’a pas été validé. Motif : ${reason || "Veuillez consulter votre profil."} Corrigez-le puis soumettez-le à nouveau.`,
    data: { kind: approved ? "PROVIDER_PROFILE_APPROVED" : "PROVIDER_PROFILE_REJECTED", providerId: profile.id },
  } });
  if (approved) {
    const user = await tx.user.findUnique({
      where: { id: profile.userId },
      select: { email: true, isEmailVerified: true, role: true },
    });
    if (user?.isEmailVerified && user.role === "PROVIDER") {
      const kind = "PROVIDER_PROFILE_APPROVED";
      const eventKey = kind + ":" + notification.id;
      await tx.workEmailNotice.upsert({
        where: { eventKey }, update: {},
        create: { eventKey, kind, recipient: user.email },
      });
    }
  }
}
