-- CreateEnum
CREATE TYPE "CommissionStatus" AS ENUM ('NOT_SET', 'RESERVED', 'WAIVED', 'DEBITED', 'RELEASED');

-- CreateEnum
CREATE TYPE "WalletTransactionType" AS ENUM ('RECHARGE', 'COMMISSION', 'ADMIN_CREDIT', 'ADMIN_DEBIT', 'REFUND');

-- CreateEnum
CREATE TYPE "WalletRechargeStatus" AS ENUM ('PENDING', 'SUCCEEDED', 'FAILED', 'CANCELLED');

-- AlterEnum
ALTER TYPE "ContactRequestStatus" ADD VALUE 'COMPLETED';

-- AlterTable
ALTER TABLE "ContactRequest" ADD COLUMN     "clientTotalAmount" INTEGER,
ADD COLUMN     "commissionAmount" INTEGER,
ADD COLUMN     "commissionDebitedAt" TIMESTAMP(3),
ADD COLUMN     "commissionRateBps" INTEGER,
ADD COLUMN     "commissionStatus" "CommissionStatus" NOT NULL DEFAULT 'NOT_SET',
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "nominalCommission" INTEGER,
ADD COLUMN     "serviceAmount" INTEGER,
ADD COLUMN     "usesFreeTrial" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Mission" ADD COLUMN     "clientTotalAmount" INTEGER,
ADD COLUMN     "commissionAmount" INTEGER,
ADD COLUMN     "commissionDebitedAt" TIMESTAMP(3),
ADD COLUMN     "commissionRateBps" INTEGER,
ADD COLUMN     "commissionStatus" "CommissionStatus" NOT NULL DEFAULT 'NOT_SET',
ADD COLUMN     "completedAt" TIMESTAMP(3),
ADD COLUMN     "nominalCommission" INTEGER,
ADD COLUMN     "serviceAmount" INTEGER,
ADD COLUMN     "usesFreeTrial" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ProviderProfile" ADD COLUMN     "freeTrialUsedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "PlatformSettings" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "commissionRateBps" INTEGER NOT NULL DEFAULT 1500,
    "minimumWalletBalance" INTEGER NOT NULL DEFAULT 2000,
    "freeTrialMaxCommission" INTEGER NOT NULL DEFAULT 1000,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderWallet" (
    "id" TEXT NOT NULL,
    "providerId" TEXT NOT NULL,
    "balance" INTEGER NOT NULL DEFAULT 0,
    "reservedBalance" INTEGER NOT NULL DEFAULT 0,
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProviderWallet_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletTransaction" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "type" "WalletTransactionType" NOT NULL,
    "amount" INTEGER NOT NULL,
    "balanceBefore" INTEGER NOT NULL,
    "balanceAfter" INTEGER NOT NULL,
    "idempotencyKey" TEXT NOT NULL,
    "description" TEXT,
    "missionId" TEXT,
    "contactRequestId" TEXT,
    "rechargeId" TEXT,
    "adminId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "WalletTransaction_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WalletRecharge" (
    "id" TEXT NOT NULL,
    "walletId" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'XOF',
    "operator" TEXT NOT NULL,
    "paymentProvider" TEXT NOT NULL,
    "externalReference" TEXT,
    "reference" TEXT NOT NULL,
    "status" "WalletRechargeStatus" NOT NULL DEFAULT 'PENDING',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "WalletRecharge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProviderActiveWork" (
    "providerId" TEXT NOT NULL,
    "missionId" TEXT,
    "contactRequestId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProviderActiveWork_pkey" PRIMARY KEY ("providerId")
);

-- CreateIndex
CREATE UNIQUE INDEX "ProviderWallet_providerId_key" ON "ProviderWallet"("providerId");

-- CreateIndex
CREATE UNIQUE INDEX "WalletTransaction_idempotencyKey_key" ON "WalletTransaction"("idempotencyKey");

-- CreateIndex
CREATE UNIQUE INDEX "WalletTransaction_rechargeId_key" ON "WalletTransaction"("rechargeId");

-- CreateIndex
CREATE INDEX "WalletTransaction_walletId_createdAt_idx" ON "WalletTransaction"("walletId", "createdAt");

-- CreateIndex
CREATE INDEX "WalletTransaction_missionId_idx" ON "WalletTransaction"("missionId");

-- CreateIndex
CREATE INDEX "WalletTransaction_contactRequestId_idx" ON "WalletTransaction"("contactRequestId");

-- CreateIndex
CREATE INDEX "WalletTransaction_type_createdAt_idx" ON "WalletTransaction"("type", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "WalletRecharge_reference_key" ON "WalletRecharge"("reference");

-- CreateIndex
CREATE INDEX "WalletRecharge_walletId_createdAt_idx" ON "WalletRecharge"("walletId", "createdAt");

-- CreateIndex
CREATE INDEX "WalletRecharge_status_idx" ON "WalletRecharge"("status");

-- CreateIndex
CREATE UNIQUE INDEX "WalletRecharge_paymentProvider_externalReference_key" ON "WalletRecharge"("paymentProvider", "externalReference");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderActiveWork_missionId_key" ON "ProviderActiveWork"("missionId");

-- CreateIndex
CREATE UNIQUE INDEX "ProviderActiveWork_contactRequestId_key" ON "ProviderActiveWork"("contactRequestId");

-- AddForeignKey
ALTER TABLE "ProviderWallet" ADD CONSTRAINT "ProviderWallet_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ProviderProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "ProviderWallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_contactRequestId_fkey" FOREIGN KEY ("contactRequestId") REFERENCES "ContactRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_rechargeId_fkey" FOREIGN KEY ("rechargeId") REFERENCES "WalletRecharge"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletTransaction" ADD CONSTRAINT "WalletTransaction_adminId_fkey" FOREIGN KEY ("adminId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WalletRecharge" ADD CONSTRAINT "WalletRecharge_walletId_fkey" FOREIGN KEY ("walletId") REFERENCES "ProviderWallet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderActiveWork" ADD CONSTRAINT "ProviderActiveWork_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "ProviderProfile"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderActiveWork" ADD CONSTRAINT "ProviderActiveWork_missionId_fkey" FOREIGN KEY ("missionId") REFERENCES "Mission"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProviderActiveWork" ADD CONSTRAINT "ProviderActiveWork_contactRequestId_fkey" FOREIGN KEY ("contactRequestId") REFERENCES "ContactRequest"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
