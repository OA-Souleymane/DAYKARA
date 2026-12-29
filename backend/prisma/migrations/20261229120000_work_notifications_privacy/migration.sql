ALTER TABLE "MissionGuest" DROP CONSTRAINT "MissionGuest_contact_check";
ALTER TABLE "MissionGuest" ADD COLUMN "otherContact" TEXT, ADD COLUMN "trackingHash" TEXT;
CREATE UNIQUE INDEX "MissionGuest_trackingHash_key" ON "MissionGuest"("trackingHash");
-- Existing visitors have contacts; new contactless visitors need a private tracking token.
ALTER TABLE "MissionGuest" ADD CONSTRAINT "MissionGuest_contact_or_tracking_check" CHECK (
  ("phone" IS NOT NULL AND length(trim("phone")) > 0) OR
  ("email" IS NOT NULL AND length(trim("email")) > 0) OR
  ("trackingHash" IS NOT NULL AND length("trackingHash") = 64)
);

CREATE TABLE "WorkPrivateText" (
  "id" TEXT NOT NULL,
  "missionId" TEXT,
  "contactRequestId" TEXT,
  "original" JSONB NOT NULL,
  CONSTRAINT "WorkPrivateText_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "WorkPrivateText_target_check" CHECK (("missionId" IS NOT NULL) <> ("contactRequestId" IS NOT NULL)),
  CONSTRAINT "WorkPrivateText_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "WorkPrivateText_contactRequestId_fkey" FOREIGN KEY ("contactRequestId") REFERENCES "ContactRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "WorkPrivateText_missionId_key" ON "WorkPrivateText"("missionId");
CREATE UNIQUE INDEX "WorkPrivateText_contactRequestId_key" ON "WorkPrivateText"("contactRequestId");

CREATE TABLE "WorkEmailNotice" (
  "id" TEXT NOT NULL,
  "eventKey" TEXT NOT NULL,
  "recipient" TEXT NOT NULL,
  "kind" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "attempts" INTEGER NOT NULL DEFAULT 0,
  "nextAttemptAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "claimedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "WorkEmailNotice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "WorkEmailNotice_eventKey_key" ON "WorkEmailNotice"("eventKey");
CREATE INDEX "WorkEmailNotice_status_nextAttemptAt_idx" ON "WorkEmailNotice"("status", "nextAttemptAt");
