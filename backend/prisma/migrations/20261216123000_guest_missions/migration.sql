-- Les missions et demandes déjà présentes restent intactes.
ALTER TABLE "Mission" ALTER COLUMN "clientId" DROP NOT NULL;

CREATE TABLE "MissionGuest" (
    "missionId" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MissionGuest_pkey" PRIMARY KEY ("missionId"),
    CONSTRAINT "MissionGuest_contact_check" CHECK (
      ("phone" IS NOT NULL AND length(trim("phone")) > 0)
      OR ("email" IS NOT NULL AND length(trim("email")) > 0)
    ),
    CONSTRAINT "MissionGuest_missionId_fkey" FOREIGN KEY ("missionId")
      REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "MissionGuest_phone_createdAt_idx" ON "MissionGuest"("phone", "createdAt");
CREATE INDEX "MissionGuest_email_createdAt_idx" ON "MissionGuest"("email", "createdAt");

-- Réutiliser les preuves d'acceptation visiteur pour les deux types de demandes.
ALTER TABLE "GuestLegalAcceptance"
  ALTER COLUMN "contactRequestId" DROP NOT NULL,
  ADD COLUMN "missionId" TEXT,
  ADD CONSTRAINT "GuestLegalAcceptance_target_check" CHECK (
    ("contactRequestId" IS NOT NULL AND "missionId" IS NULL)
    OR ("contactRequestId" IS NULL AND "missionId" IS NOT NULL)
  ),
  ADD CONSTRAINT "GuestLegalAcceptance_missionId_fkey" FOREIGN KEY ("missionId")
    REFERENCES "Mission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "GuestLegalAcceptance_missionId_documentId_key"
  ON "GuestLegalAcceptance"("missionId", "documentId");
