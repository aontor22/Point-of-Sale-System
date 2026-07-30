-- Phase 14B: company-scoped landed-cost allocation and atomic inventory capitalization.
DO $$ BEGIN
  CREATE TYPE "LandedCostStatus" AS ENUM ('DRAFT', 'POSTED', 'CANCELLED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LandedCostChargeType" AS ENUM (
    'FREIGHT', 'CUSTOMS', 'INSURANCE', 'TRANSPORT', 'HANDLING', 'OTHER'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "LandedCostAllocationMethod" AS ENUM (
    'BY_QUANTITY', 'BY_VALUE', 'MANUAL'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE "LandedCost" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "purchaseId" TEXT NOT NULL,
  "referenceNo" TEXT NOT NULL,
  "status" "LandedCostStatus" NOT NULL DEFAULT 'DRAFT',
  "effectiveDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "vendorName" TEXT,
  "notes" TEXT,
  "totalCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "paidAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "dueAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "inventoryIncrease" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "expenseRecognized" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "roundingDifference" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "paymentMethod" "PaymentMethod",
  "createRequestId" TEXT,
  "createRequestHash" TEXT,
  "postRequestId" TEXT,
  "postRequestHash" TEXT,
  "cancellationNote" TEXT,
  "createdById" TEXT,
  "postedById" TEXT,
  "cancelledById" TEXT,
  "postedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LandedCost_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LandedCost_non_negative_amounts_check"
    CHECK ("totalCost" >= 0 AND "paidAmount" >= 0 AND "dueAmount" >= 0
      AND "inventoryIncrease" >= 0 AND "expenseRecognized" >= 0),
  CONSTRAINT "LandedCost_paid_not_above_total_check"
    CHECK ("paidAmount" <= "totalCost")
);

CREATE TABLE "LandedCostCharge" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "landedCostId" TEXT NOT NULL,
  "type" "LandedCostChargeType" NOT NULL,
  "allocationMethod" "LandedCostAllocationMethod" NOT NULL,
  "description" TEXT,
  "amount" DECIMAL(14,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LandedCostCharge_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LandedCostCharge_positive_amount_check" CHECK ("amount" > 0)
);

CREATE TABLE "LandedCostAllocation" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "landedCostId" TEXT NOT NULL,
  "chargeId" TEXT NOT NULL,
  "purchaseItemId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "productBatchId" TEXT NOT NULL,
  "basisQuantity" INTEGER NOT NULL,
  "basisValue" DECIMAL(14,2) NOT NULL,
  "allocatedAmount" DECIMAL(14,2) NOT NULL,
  "perUnitIncrement" DECIMAL(14,4) NOT NULL DEFAULT 0,
  "batchQuantityAtPost" INTEGER,
  "previousBatchCost" DECIMAL(14,2),
  "newBatchCost" DECIMAL(14,2),
  "capitalizedAmount" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "expenseRecognized" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "roundingDifference" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LandedCostAllocation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "LandedCostAllocation_non_negative_basis_check"
    CHECK ("basisQuantity" >= 0 AND "basisValue" >= 0 AND "allocatedAmount" >= 0)
);

CREATE UNIQUE INDEX "LandedCost_companyId_referenceNo_key"
  ON "LandedCost"("companyId", "referenceNo");
CREATE UNIQUE INDEX "LandedCost_companyId_createRequestId_key"
  ON "LandedCost"("companyId", "createRequestId");
CREATE UNIQUE INDEX "LandedCost_companyId_postRequestId_key"
  ON "LandedCost"("companyId", "postRequestId");
CREATE INDEX "LandedCost_companyId_status_effectiveDate_idx"
  ON "LandedCost"("companyId", "status", "effectiveDate");
CREATE INDEX "LandedCost_companyId_purchaseId_createdAt_idx"
  ON "LandedCost"("companyId", "purchaseId", "createdAt");
CREATE INDEX "LandedCostCharge_companyId_landedCostId_idx"
  ON "LandedCostCharge"("companyId", "landedCostId");
CREATE INDEX "LandedCostCharge_companyId_type_idx"
  ON "LandedCostCharge"("companyId", "type");
CREATE UNIQUE INDEX "LandedCostAllocation_chargeId_purchaseItemId_key"
  ON "LandedCostAllocation"("chargeId", "purchaseItemId");
CREATE INDEX "LandedCostAllocation_companyId_landedCostId_idx"
  ON "LandedCostAllocation"("companyId", "landedCostId");
CREATE INDEX "LandedCostAllocation_companyId_purchaseItemId_idx"
  ON "LandedCostAllocation"("companyId", "purchaseItemId");
CREATE INDEX "LandedCostAllocation_companyId_productBatchId_idx"
  ON "LandedCostAllocation"("companyId", "productBatchId");

ALTER TABLE "LandedCost"
  ADD CONSTRAINT "LandedCost_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCost_purchaseId_fkey"
  FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCost_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCost_postedById_fkey"
  FOREIGN KEY ("postedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCost_cancelledById_fkey"
  FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "LandedCostCharge"
  ADD CONSTRAINT "LandedCostCharge_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCostCharge_landedCostId_fkey"
  FOREIGN KEY ("landedCostId") REFERENCES "LandedCost"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "LandedCostAllocation"
  ADD CONSTRAINT "LandedCostAllocation_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCostAllocation_landedCostId_fkey"
  FOREIGN KEY ("landedCostId") REFERENCES "LandedCost"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCostAllocation_chargeId_fkey"
  FOREIGN KEY ("chargeId") REFERENCES "LandedCostCharge"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCostAllocation_purchaseItemId_fkey"
  FOREIGN KEY ("purchaseItemId") REFERENCES "PurchaseItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCostAllocation_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "LandedCostAllocation_productBatchId_fkey"
  FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt")
VALUES
  (gen_random_uuid()::text, 'purchases', 'landed-cost.view', 'purchases.landed-cost.view', 'View landed cost allocations', NOW()),
  (gen_random_uuid()::text, 'purchases', 'landed-cost.manage', 'purchases.landed-cost.manage', 'Create and edit draft landed costs', NOW()),
  (gen_random_uuid()::text, 'purchases', 'landed-cost.post', 'purchases.landed-cost.post', 'Post landed costs to inventory and accounting', NOW())
ON CONFLICT ("key") DO UPDATE SET
  "module" = EXCLUDED."module",
  "action" = EXCLUDED."action",
  "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT gen_random_uuid()::text, r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" = ANY(
  CASE
    WHEN r."slug" IN ('admin', 'manager', 'purchase-manager')
      THEN ARRAY['purchases.landed-cost.view','purchases.landed-cost.manage','purchases.landed-cost.post']::TEXT[]
    WHEN r."slug" IN ('inventory-manager', 'accountant')
      THEN ARRAY['purchases.landed-cost.view','purchases.landed-cost.post']::TEXT[]
    WHEN r."slug" IN ('report-viewer')
      THEN ARRAY['purchases.landed-cost.view']::TEXT[]
    ELSE ARRAY[]::TEXT[]
  END
)
WHERE r."status" = TRUE
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
