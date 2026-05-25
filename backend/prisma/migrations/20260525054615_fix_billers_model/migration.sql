-- AlterTable
ALTER TABLE "Biller" ADD COLUMN     "address" TEXT,
ADD COLUMN     "deletedAt" TIMESTAMP(3);

-- CreateIndex
CREATE INDEX "Biller_companyId_idx" ON "Biller"("companyId");

-- CreateIndex
CREATE INDEX "Biller_status_idx" ON "Biller"("status");
