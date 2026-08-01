-- Phase 14E: immutable, idempotent manufacturing production-run reversal.

ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'MANUFACTURING_REVERSAL_IN';
ALTER TYPE "StockMovementType" ADD VALUE IF NOT EXISTS 'MANUFACTURING_REVERSAL_OUT';

ALTER TABLE "ManufacturingCompletion"
  ADD COLUMN "outputBatchQuantityAfter" INTEGER,
  ADD COLUMN "outputBatchCostAfter" DECIMAL(12,2),
  ADD COLUMN "finishedProductQuantityAfter" INTEGER,
  ADD COLUMN "finishedProductCostAfter" DECIMAL(12,2),
  ADD COLUMN "reversalRequestId" TEXT,
  ADD COLUMN "reversalRequestHash" TEXT,
  ADD COLUMN "reversalReason" TEXT,
  ADD COLUMN "reversedById" TEXT,
  ADD COLUMN "reversedAt" TIMESTAMP(3);

ALTER TABLE "ManufacturingCompletionMaterial"
  ADD COLUMN "batchQuantityAfter" INTEGER,
  ADD COLUMN "batchCostAfter" DECIMAL(12,2),
  ADD COLUMN "productQuantityAfter" INTEGER;

ALTER TABLE "ManufacturingCompletion"
  ADD CONSTRAINT "ManufacturingCompletion_post_state_check" CHECK (
    (
      "outputBatchQuantityAfter" IS NULL
      AND "outputBatchCostAfter" IS NULL
      AND "finishedProductQuantityAfter" IS NULL
      AND "finishedProductCostAfter" IS NULL
    )
    OR
    (
      "outputBatchQuantityAfter" IS NOT NULL
      AND "outputBatchCostAfter" IS NOT NULL
      AND "finishedProductQuantityAfter" IS NOT NULL
      AND "finishedProductCostAfter" IS NOT NULL
      AND "outputBatchQuantityAfter" >= 0
      AND "outputBatchCostAfter" >= 0
      AND "finishedProductQuantityAfter" >= 0
      AND "finishedProductCostAfter" >= 0
    )
  ),
  ADD CONSTRAINT "ManufacturingCompletion_reversal_state_check" CHECK (
    (
      "reversedAt" IS NULL
      AND "reversalRequestId" IS NULL
      AND "reversalRequestHash" IS NULL
      AND "reversalReason" IS NULL
      AND "reversedById" IS NULL
    )
    OR
    (
      "reversedAt" IS NOT NULL
      AND "reversalRequestId" IS NOT NULL
      AND LENGTH("reversalRequestId") BETWEEN 8 AND 120
      AND "reversalRequestHash" IS NOT NULL
      AND "reversalReason" IS NOT NULL
      AND LENGTH(BTRIM("reversalReason")) > 0
    )
  );

ALTER TABLE "ManufacturingCompletionMaterial"
  ADD CONSTRAINT "ManufacturingCompletionMaterial_post_state_check" CHECK (
    (
      "batchQuantityAfter" IS NULL
      AND "batchCostAfter" IS NULL
      AND "productQuantityAfter" IS NULL
    )
    OR
    (
      "batchQuantityAfter" IS NOT NULL
      AND "batchCostAfter" IS NOT NULL
      AND "productQuantityAfter" IS NOT NULL
      AND "batchQuantityAfter" >= 0
      AND "batchCostAfter" >= 0
      AND "productQuantityAfter" >= 0
    )
  );

CREATE UNIQUE INDEX "ManufacturingCompletion_companyId_reversalRequestId_key"
  ON "ManufacturingCompletion"("companyId", "reversalRequestId");
CREATE INDEX "ManufacturingCompletion_companyId_reversedAt_idx"
  ON "ManufacturingCompletion"("companyId", "reversedAt");

ALTER TABLE "ManufacturingCompletion"
  ADD CONSTRAINT "ManufacturingCompletion_reversedById_fkey"
  FOREIGN KEY ("reversedById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt")
VALUES (
  gen_random_uuid()::text,
  'manufacturing',
  'reverse',
  'manufacturing.reverse',
  'Reverse the latest unchanged manufacturing production run',
  NOW()
)
ON CONFLICT ("key") DO UPDATE SET
  "module" = EXCLUDED."module",
  "action" = EXCLUDED."action",
  "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT gen_random_uuid()::text, role."id", permission."id"
FROM "Role" role
JOIN "Permission" permission ON permission."key" = 'manufacturing.reverse'
WHERE role."status" = TRUE
  AND role."slug" IN ('admin', 'manager', 'inventory-manager')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
