-- Missions existantes : les 4 colonnes restent NULL.
ALTER TABLE "Mission"
  ADD COLUMN "imageUrl" TEXT,
  ADD COLUMN "imageSize" INTEGER,
  ADD COLUMN "imageWidth" INTEGER,
  ADD COLUMN "imageHeight" INTEGER,
  ADD CONSTRAINT "Mission_image_metadata_check" CHECK (
    ("imageUrl" IS NULL AND "imageSize" IS NULL AND "imageWidth" IS NULL AND "imageHeight" IS NULL)
    OR ("imageUrl" IS NOT NULL AND "imageSize" IS NOT NULL AND "imageWidth" IS NOT NULL AND "imageHeight" IS NOT NULL
        AND "imageSize" BETWEEN 1 AND 409600 AND "imageWidth" BETWEEN 1 AND 1280 AND "imageHeight" BETWEEN 1 AND 1280)
  );

CREATE TABLE "MissionPhoto" (
  "missionId" TEXT NOT NULL,
  "data" BYTEA NOT NULL,
  CONSTRAINT "MissionPhoto_pkey" PRIMARY KEY ("missionId"),
  CONSTRAINT "MissionPhoto_data_check" CHECK (octet_length("data") BETWEEN 1 AND 409600),
  CONSTRAINT "MissionPhoto_missionId_fkey" FOREIGN KEY ("missionId")
    REFERENCES "Mission"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
