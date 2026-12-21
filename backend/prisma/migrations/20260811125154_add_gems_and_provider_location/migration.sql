-- CreateEnum
CREATE TYPE "GemTransactionType" AS ENUM ('PURCHASE', 'DEBIT', 'BONUS', 'REFUND', 'ADMIN_ADJUSTMENT');

-- AlterTable
ALTER TABLE "ProviderProfile" ADD COLUMN     "gemBalance" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "latitude" DOUBLE PRECISION,
ADD COLUMN     "longitude" DOUBLE PRECISION;

-- CreateTable
CREATE TABLE "GemTransaction" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "type" "GemTransactionType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GemTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "GemTransaction_providerId_idx" ON "GemTransaction"("providerId");

-- CreateIndex
CREATE INDEX "GemTransaction_type_idx" ON "GemTransaction"("type");

-- CreateIndex
CREATE INDEX "GemTransaction_createdAt_idx" ON "GemTransaction"("createdAt");

-- CreateIndex
CREATE INDEX "ProviderProfile_latitude_idx" ON "ProviderProfile"("latitude");

-- CreateIndex
CREATE INDEX "ProviderProfile_longitude_idx" ON "ProviderProfile"("longitude");

-- CreateIndex
CREATE INDEX "ProviderProfile_gemBalance_idx" ON "ProviderProfile"("gemBalance");

-- CreateIndex
CREATE INDEX "ProviderProfile_missionsDone_idx" ON "ProviderProfile"("missionsDone");

-- AddForeignKey
ALTER TABLE "GemTransaction" ADD CONSTRAINT "GemTransaction_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ProviderProfile"("id") ON DELETE CASCADE ON UPDATE CASCADE;
