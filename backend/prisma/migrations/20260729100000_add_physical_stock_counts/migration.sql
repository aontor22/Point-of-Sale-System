-- Phase 14A: Physical stock count and batch-level reconciliation.
DO $$ BEGIN
  CREATE TYPE "StockCountStatus" AS ENUM (
    'DRAFT',
    'IN_PROGRESS',
    'SUBMITTED',
    'APPROVED',
    'POSTED',
    'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE "StockCount" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "warehouseId" TEXT,
  "storeId" TEXT,
  "countNo" TEXT NOT NULL,
  "status" "StockCountStatus" NOT NULL DEFAULT 'DRAFT',
  "notes" TEXT,
  "reviewerNote" TEXT,
  "snapshotAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "startedAt" TIMESTAMP(3),
  "submittedAt" TIMESTAMP(3),
  "approvedAt" TIMESTAMP(3),
  "postedAt" TIMESTAMP(3),
  "createdById" TEXT,
  "startedById" TEXT,
  "submittedById" TEXT,
  "approvedById" TEXT,
  "postedById" TEXT,
  "createRequestId" TEXT,
  "createRequestHash" TEXT,
  "postRequestId" TEXT,
  "postRequestHash" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StockCount_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StockCount_exactly_one_location_check"
    CHECK (("warehouseId" IS NOT NULL) <> ("storeId" IS NOT NULL))
);

CREATE TABLE "StockCountItem" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "stockCountId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "productBatchId" TEXT,
  "lineKey" TEXT NOT NULL,
  "batchNo" TEXT NOT NULL,
  "systemQuantity" INTEGER NOT NULL,
  "countedQuantity" INTEGER,
  "varianceQuantity" INTEGER NOT NULL DEFAULT 0,
  "unitCost" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "varianceValue" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "reason" TEXT,
  "note" TEXT,
  "snapshotBatchUpdatedAt" TIMESTAMP(3),
  "countedById" TEXT,
  "countedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StockCountItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "StockCountItem_non_negative_system_check" CHECK ("systemQuantity" >= 0),
  CONSTRAINT "StockCountItem_non_negative_counted_check" CHECK ("countedQuantity" IS NULL OR "countedQuantity" >= 0)
);

CREATE TABLE "StockCountEvent" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "stockCountId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "fromStatus" "StockCountStatus",
  "toStatus" "StockCountStatus",
  "actorId" TEXT,
  "note" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StockCountEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StockCount_companyId_countNo_key"
  ON "StockCount"("companyId", "countNo");
CREATE UNIQUE INDEX "StockCount_companyId_createRequestId_key"
  ON "StockCount"("companyId", "createRequestId");
CREATE UNIQUE INDEX "StockCount_companyId_postRequestId_key"
  ON "StockCount"("companyId", "postRequestId");
CREATE INDEX "StockCount_companyId_status_createdAt_idx"
  ON "StockCount"("companyId", "status", "createdAt");
CREATE INDEX "StockCount_companyId_warehouseId_status_idx"
  ON "StockCount"("companyId", "warehouseId", "status");
CREATE INDEX "StockCount_companyId_storeId_status_idx"
  ON "StockCount"("companyId", "storeId", "status");
CREATE UNIQUE INDEX "StockCount_one_open_warehouse_key"
  ON "StockCount"("companyId", "warehouseId")
  WHERE "warehouseId" IS NOT NULL
    AND "status" IN ('DRAFT', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED');
CREATE UNIQUE INDEX "StockCount_one_open_store_key"
  ON "StockCount"("companyId", "storeId")
  WHERE "storeId" IS NOT NULL
    AND "status" IN ('DRAFT', 'IN_PROGRESS', 'SUBMITTED', 'APPROVED');

CREATE UNIQUE INDEX "StockCountItem_stockCountId_lineKey_key"
  ON "StockCountItem"("stockCountId", "lineKey");
CREATE INDEX "StockCountItem_companyId_stockCountId_idx"
  ON "StockCountItem"("companyId", "stockCountId");
CREATE INDEX "StockCountItem_companyId_productId_idx"
  ON "StockCountItem"("companyId", "productId");
CREATE INDEX "StockCountItem_companyId_productBatchId_idx"
  ON "StockCountItem"("companyId", "productBatchId");

CREATE INDEX "StockCountEvent_companyId_stockCountId_createdAt_idx"
  ON "StockCountEvent"("companyId", "stockCountId", "createdAt");
CREATE INDEX "StockCountEvent_companyId_action_createdAt_idx"
  ON "StockCountEvent"("companyId", "action", "createdAt");

ALTER TABLE "StockCount"
  ADD CONSTRAINT "StockCount_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCount_warehouseId_fkey"
  FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCount_storeId_fkey"
  FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCount_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCount_startedById_fkey"
  FOREIGN KEY ("startedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCount_submittedById_fkey"
  FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCount_approvedById_fkey"
  FOREIGN KEY ("approvedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCount_postedById_fkey"
  FOREIGN KEY ("postedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "StockCountItem"
  ADD CONSTRAINT "StockCountItem_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCountItem_stockCountId_fkey"
  FOREIGN KEY ("stockCountId") REFERENCES "StockCount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCountItem_productId_fkey"
  FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCountItem_productBatchId_fkey"
  FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCountItem_countedById_fkey"
  FOREIGN KEY ("countedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "StockCountEvent"
  ADD CONSTRAINT "StockCountEvent_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCountEvent_stockCountId_fkey"
  FOREIGN KEY ("stockCountId") REFERENCES "StockCount"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "StockCountEvent_actorId_fkey"
  FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Dedicated stock-count permissions. Existing system roles receive safe defaults;
-- custom roles can be configured from Roles & Permissions after deployment.
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt")
VALUES
  (gen_random_uuid()::text, 'stock', 'count.view', 'stock.count.view', 'View physical stock counts', NOW()),
  (gen_random_uuid()::text, 'stock', 'count.manage', 'stock.count.manage', 'Create and enter physical stock counts', NOW()),
  (gen_random_uuid()::text, 'stock', 'count.approve', 'stock.count.approve', 'Approve or return submitted physical stock counts', NOW()),
  (gen_random_uuid()::text, 'stock', 'count.post', 'stock.count.post', 'Post approved physical stock count variances', NOW())
ON CONFLICT ("key") DO UPDATE SET
  "module" = EXCLUDED."module",
  "action" = EXCLUDED."action",
  "description" = EXCLUDED."description";

INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT gen_random_uuid()::text, r."id", p."id"
FROM "Role" r
JOIN "Permission" p ON p."key" = ANY(
  CASE
    WHEN r."slug" IN ('admin', 'manager', 'inventory-manager')
      THEN ARRAY['stock.count.view','stock.count.manage','stock.count.approve','stock.count.post']::TEXT[]
    WHEN r."slug" IN ('report-viewer')
      THEN ARRAY['stock.count.view']::TEXT[]
    ELSE ARRAY[]::TEXT[]
  END
)
WHERE r."status" = TRUE
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
