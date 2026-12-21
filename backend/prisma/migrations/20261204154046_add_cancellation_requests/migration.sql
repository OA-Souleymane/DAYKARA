-- CreateEnum
CREATE TYPE "CancellationRequestStatus" AS ENUM ('NONE', 'PENDING', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "ContactRequest" ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "cancellationRequestedAt" TIMESTAMP(3),
ADD COLUMN     "cancellationReviewNote" TEXT,
ADD COLUMN     "cancellationReviewedAt" TIMESTAMP(3),
ADD COLUMN     "cancellationReviewedBy" TEXT,
ADD COLUMN     "cancellationStatus" "CancellationRequestStatus" NOT NULL DEFAULT 'NONE';

-- AlterTable
ALTER TABLE "Mission" ADD COLUMN     "cancellationReason" TEXT,
ADD COLUMN     "cancellationRequestedAt" TIMESTAMP(3),
ADD COLUMN     "cancellationReviewNote" TEXT,
ADD COLUMN     "cancellationReviewedAt" TIMESTAMP(3),
ADD COLUMN     "cancellationReviewedBy" TEXT,
ADD COLUMN     "cancellationStatus" "CancellationRequestStatus" NOT NULL DEFAULT 'NONE';

-- CreateIndex
CREATE INDEX "ContactRequest_cancellationStatus_cancellationRequestedAt_idx" ON "ContactRequest"("cancellationStatus", "cancellationRequestedAt");

-- CreateIndex
CREATE INDEX "Mission_cancellationStatus_cancellationRequestedAt_idx" ON "Mission"("cancellationStatus", "cancellationRequestedAt");
