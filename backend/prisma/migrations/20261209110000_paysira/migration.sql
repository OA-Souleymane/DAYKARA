CREATE TABLE "PaySiraConfig" (
  "id" TEXT NOT NULL DEFAULT 'global',
  "encryptedKey" TEXT NOT NULL,
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "PaySiraConfig_pkey" PRIMARY KEY ("id")
);
ALTER TABLE "WalletRecharge" ADD COLUMN "requestPhone" TEXT, ADD COLUMN "paymentMode" TEXT, ADD COLUMN "redirectUrl" TEXT;

ALTER TYPE "WalletRechargeStatus" ADD VALUE 'TEST_CONFIRMED';
