-- Phase 8: atomic purchase returns and supplier refund reconciliation.
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_RETURNED';
ALTER TYPE "PurchaseStatus" ADD VALUE IF NOT EXISTS 'RETURNED';

ALTER TABLE "Purchase"
  ADD COLUMN "originalTotalAmount" DECIMAL(12,2),
  ADD COLUMN "netTotalAmount" DECIMAL(12,2),
  ADD COLUMN "returnCreditTotal" DECIMAL(12,2) NOT NULL DEFAULT 0;

UPDATE "Purchase"
SET
  "originalTotalAmount" = "totalAmount",
  "netTotalAmount" = "totalAmount"
WHERE "originalTotalAmount" IS NULL OR "netTotalAmount" IS NULL;

ALTER TABLE "PurchaseItem"
  ADD COLUMN "productBatchId" TEXT,
  ADD COLUMN "returnedQuantity" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "PurchaseReturn"
  ADD COLUMN "purchaseId" TEXT,
  ADD COLUMN "purchaseItemId" TEXT,
  ADD COLUMN "productBatchId" TEXT,
  ADD COLUMN "requestId" TEXT,
  ADD COLUMN "requestHash" TEXT,
  ADD COLUMN "unitCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "returnSubtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "dueCreditAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "cashRefundAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "refundMethod" "PaymentMethod",
  ADD COLUMN "completedById" TEXT,
  ADD COLUMN "completedAt" TIMESTAMP(3);

ALTER TABLE "Payment"
  ADD COLUMN "purchaseReturnId" TEXT;

UPDATE "PurchaseReturn"
SET "completedAt" = "updatedAt"
WHERE "status" = 'COMPLETED' AND "completedAt" IS NULL;

CREATE UNIQUE INDEX "PurchaseReturn_companyId_requestId_key"
  ON "PurchaseReturn"("companyId", "requestId");
CREATE INDEX "PurchaseReturn_companyId_purchaseId_createdAt_idx"
  ON "PurchaseReturn"("companyId", "purchaseId", "createdAt");
CREATE INDEX "PurchaseReturn_purchaseItemId_idx"
  ON "PurchaseReturn"("purchaseItemId");
CREATE INDEX "PurchaseReturn_productBatchId_idx"
  ON "PurchaseReturn"("productBatchId");
CREATE INDEX "PurchaseReturn_completedById_idx"
  ON "PurchaseReturn"("completedById");
CREATE INDEX "PurchaseItem_purchaseId_productId_idx"
  ON "PurchaseItem"("purchaseId", "productId");
CREATE INDEX "PurchaseItem_productBatchId_idx"
  ON "PurchaseItem"("productBatchId");
CREATE INDEX "Payment_companyId_purchaseReturnId_idx"
  ON "Payment"("companyId", "purchaseReturnId");

ALTER TABLE "PurchaseItem"
  ADD CONSTRAINT "PurchaseItem_productBatchId_fkey"
  FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "PurchaseReturn"
  ADD CONSTRAINT "PurchaseReturn_purchaseId_fkey"
  FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseReturn"
  ADD CONSTRAINT "PurchaseReturn_purchaseItemId_fkey"
  FOREIGN KEY ("purchaseItemId") REFERENCES "PurchaseItem"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "PurchaseReturn"
  ADD CONSTRAINT "PurchaseReturn_productBatchId_fkey"
  FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PurchaseReturn"
  ADD CONSTRAINT "PurchaseReturn_completedById_fkey"
  FOREIGN KEY ("completedById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "Payment"
  ADD CONSTRAINT "Payment_purchaseReturnId_fkey"
  FOREIGN KEY ("purchaseReturnId") REFERENCES "PurchaseReturn"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
