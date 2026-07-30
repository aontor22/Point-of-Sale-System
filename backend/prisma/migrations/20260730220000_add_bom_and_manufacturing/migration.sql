-- Phase 14C: Bill of materials, assembly and manufacturing execution.
DO $$ BEGIN
  CREATE TYPE "BomStatus" AS ENUM ('DRAFT', 'ACTIVE', 'INACTIVE', 'ARCHIVED');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "ManufacturingOrderStatus" AS ENUM (
    'DRAFT', 'RELEASED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "StockMovementType" ADD VALUE 'MANUFACTURING_IN';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TYPE "StockMovementType" ADD VALUE 'MANUFACTURING_OUT';
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE "BillOfMaterial" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "finishedProductId" TEXT NOT NULL,
  "yieldQuantity" INTEGER NOT NULL DEFAULT 1,
  "status" "BomStatus" NOT NULL DEFAULT 'DRAFT',
  "notes" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillOfMaterial_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BillOfMaterial_version_positive_check" CHECK ("version" > 0),
  CONSTRAINT "BillOfMaterial_yield_positive_check" CHECK ("yieldQuantity" > 0)
);

CREATE TABLE "BillOfMaterialItem" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "bomId" TEXT NOT NULL,
  "componentProductId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "wastagePercent" DECIMAL(7,4) NOT NULL DEFAULT 0,
  "sortOrder" INTEGER NOT NULL DEFAULT 0,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillOfMaterialItem_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BillOfMaterialItem_quantity_positive_check" CHECK ("quantity" > 0),
  CONSTRAINT "BillOfMaterialItem_wastage_range_check" CHECK ("wastagePercent" >= 0 AND "wastagePercent" <= 100)
);

CREATE TABLE "ManufacturingOrder" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "orderNo" TEXT NOT NULL,
  "bomId" TEXT NOT NULL,
  "finishedProductId" TEXT NOT NULL,
  "warehouseId" TEXT,
  "storeId" TEXT,
  "status" "ManufacturingOrderStatus" NOT NULL DEFAULT 'DRAFT',
  "plannedQuantity" INTEGER NOT NULL,
  "completedQuantity" INTEGER NOT NULL DEFAULT 0,
  "outputBatchNo" TEXT,
  "manufacturedDate" TIMESTAMP(3),
  "expiryDate" TIMESTAMP(3),
  "notes" TEXT,
  "totalMaterialCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "outputUnitCost" DECIMAL(14,4) NOT NULL DEFAULT 0,
  "createRequestId" TEXT,
  "createRequestHash" TEXT,
  "completeRequestId" TEXT,
  "completeRequestHash" TEXT,
  "cancellationNote" TEXT,
  "createdById" TEXT,
  "releasedById" TEXT,
  "completedById" TEXT,
  "cancelledById" TEXT,
  "releasedAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManufacturingOrder_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ManufacturingOrder_exactly_one_location_check" CHECK (("warehouseId" IS NOT NULL) <> ("storeId" IS NOT NULL)),
  CONSTRAINT "ManufacturingOrder_planned_positive_check" CHECK ("plannedQuantity" > 0),
  CONSTRAINT "ManufacturingOrder_completed_range_check" CHECK ("completedQuantity" >= 0 AND "completedQuantity" <= "plannedQuantity"),
  CONSTRAINT "ManufacturingOrder_cost_non_negative_check" CHECK ("totalMaterialCost" >= 0 AND "outputUnitCost" >= 0)
);

CREATE TABLE "ManufacturingMaterial" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "manufacturingOrderId" TEXT NOT NULL,
  "componentProductId" TEXT NOT NULL,
  "productBatchId" TEXT NOT NULL,
  "plannedQuantity" INTEGER NOT NULL,
  "consumedQuantity" INTEGER NOT NULL DEFAULT 0,
  "unitCost" DECIMAL(14,4) NOT NULL DEFAULT 0,
  "totalCost" DECIMAL(14,2) NOT NULL DEFAULT 0,
  "snapshotBatchQuantity" INTEGER NOT NULL,
  "snapshotBatchUpdatedAt" TIMESTAMP(3) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManufacturingMaterial_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ManufacturingMaterial_planned_positive_check" CHECK ("plannedQuantity" > 0),
  CONSTRAINT "ManufacturingMaterial_consumed_range_check" CHECK ("consumedQuantity" >= 0 AND "consumedQuantity" <= "plannedQuantity"),
  CONSTRAINT "ManufacturingMaterial_cost_non_negative_check" CHECK ("unitCost" >= 0 AND "totalCost" >= 0),
  CONSTRAINT "ManufacturingMaterial_snapshot_non_negative_check" CHECK ("snapshotBatchQuantity" >= 0)
);

CREATE TABLE "ManufacturingOutput" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "manufacturingOrderId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "productBatchId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "unitCost" DECIMAL(14,4) NOT NULL,
  "totalCost" DECIMAL(14,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManufacturingOutput_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ManufacturingOutput_quantity_positive_check" CHECK ("quantity" > 0),
  CONSTRAINT "ManufacturingOutput_cost_non_negative_check" CHECK ("unitCost" >= 0 AND "totalCost" >= 0)
);

CREATE TABLE "ManufacturingEvent" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "manufacturingOrderId" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "fromStatus" "ManufacturingOrderStatus",
  "toStatus" "ManufacturingOrderStatus",
  "actorId" TEXT,
  "note" TEXT,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManufacturingEvent_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BillOfMaterial_companyId_code_version_key"
  ON "BillOfMaterial"("companyId", "code", "version");
CREATE INDEX "BillOfMaterial_companyId_finishedProductId_status_idx"
  ON "BillOfMaterial"("companyId", "finishedProductId", "status");
CREATE INDEX "BillOfMaterial_companyId_status_updatedAt_idx"
  ON "BillOfMaterial"("companyId", "status", "updatedAt");
CREATE UNIQUE INDEX "BillOfMaterial_one_active_product_key"
  ON "BillOfMaterial"("companyId", "finishedProductId") WHERE "status" = 'ACTIVE';

CREATE UNIQUE INDEX "BillOfMaterialItem_bomId_componentProductId_key"
  ON "BillOfMaterialItem"("bomId", "componentProductId");
CREATE INDEX "BillOfMaterialItem_companyId_bomId_idx"
  ON "BillOfMaterialItem"("companyId", "bomId");
CREATE INDEX "BillOfMaterialItem_companyId_componentProductId_idx"
  ON "BillOfMaterialItem"("companyId", "componentProductId");

CREATE UNIQUE INDEX "ManufacturingOrder_companyId_orderNo_key"
  ON "ManufacturingOrder"("companyId", "orderNo");
CREATE UNIQUE INDEX "ManufacturingOrder_companyId_createRequestId_key"
  ON "ManufacturingOrder"("companyId", "createRequestId");
CREATE UNIQUE INDEX "ManufacturingOrder_companyId_completeRequestId_key"
  ON "ManufacturingOrder"("companyId", "completeRequestId");
CREATE INDEX "ManufacturingOrder_companyId_status_createdAt_idx"
  ON "ManufacturingOrder"("companyId", "status", "createdAt");
CREATE INDEX "ManufacturingOrder_companyId_bomId_createdAt_idx"
  ON "ManufacturingOrder"("companyId", "bomId", "createdAt");
CREATE INDEX "ManufacturingOrder_companyId_finishedProductId_status_idx"
  ON "ManufacturingOrder"("companyId", "finishedProductId", "status");
CREATE INDEX "ManufacturingOrder_companyId_warehouseId_status_idx"
  ON "ManufacturingOrder"("companyId", "warehouseId", "status");
CREATE INDEX "ManufacturingOrder_companyId_storeId_status_idx"
  ON "ManufacturingOrder"("companyId", "storeId", "status");

CREATE UNIQUE INDEX "ManufacturingMaterial_order_batch_key"
  ON "ManufacturingMaterial"("manufacturingOrderId", "productBatchId");
CREATE INDEX "ManufacturingMaterial_companyId_order_idx"
  ON "ManufacturingMaterial"("companyId", "manufacturingOrderId");
CREATE INDEX "ManufacturingMaterial_companyId_component_idx"
  ON "ManufacturingMaterial"("companyId", "componentProductId");
CREATE INDEX "ManufacturingMaterial_companyId_batch_idx"
  ON "ManufacturingMaterial"("companyId", "productBatchId");

CREATE UNIQUE INDEX "ManufacturingOutput_manufacturingOrderId_key"
  ON "ManufacturingOutput"("manufacturingOrderId");
CREATE INDEX "ManufacturingOutput_companyId_productId_idx"
  ON "ManufacturingOutput"("companyId", "productId");
CREATE INDEX "ManufacturingOutput_companyId_productBatchId_idx"
  ON "ManufacturingOutput"("companyId", "productBatchId");
CREATE INDEX "ManufacturingEvent_companyId_order_createdAt_idx"
  ON "ManufacturingEvent"("companyId", "manufacturingOrderId", "createdAt");
CREATE INDEX "ManufacturingEvent_companyId_action_createdAt_idx"
  ON "ManufacturingEvent"("companyId", "action", "createdAt");

ALTER TABLE "BillOfMaterial"
  ADD CONSTRAINT "BillOfMaterial_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "BillOfMaterial_finishedProductId_fkey" FOREIGN KEY ("finishedProductId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "BillOfMaterial_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "BillOfMaterialItem"
  ADD CONSTRAINT "BillOfMaterialItem_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "BillOfMaterialItem_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "BillOfMaterial"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "BillOfMaterialItem_componentProductId_fkey" FOREIGN KEY ("componentProductId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ManufacturingOrder"
  ADD CONSTRAINT "ManufacturingOrder_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_bomId_fkey" FOREIGN KEY ("bomId") REFERENCES "BillOfMaterial"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_finishedProductId_fkey" FOREIGN KEY ("finishedProductId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_releasedById_fkey" FOREIGN KEY ("releasedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOrder_cancelledById_fkey" FOREIGN KEY ("cancelledById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ManufacturingMaterial"
  ADD CONSTRAINT "ManufacturingMaterial_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingMaterial_order_fkey" FOREIGN KEY ("manufacturingOrderId") REFERENCES "ManufacturingOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingMaterial_componentProductId_fkey" FOREIGN KEY ("componentProductId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingMaterial_productBatchId_fkey" FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ManufacturingOutput"
  ADD CONSTRAINT "ManufacturingOutput_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOutput_order_fkey" FOREIGN KEY ("manufacturingOrderId") REFERENCES "ManufacturingOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOutput_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingOutput_productBatchId_fkey" FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ManufacturingEvent"
  ADD CONSTRAINT "ManufacturingEvent_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingEvent_order_fkey" FOREIGN KEY ("manufacturingOrderId") REFERENCES "ManufacturingOrder"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingEvent_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt")
VALUES
  (gen_random_uuid()::text, 'manufacturing', 'view', 'manufacturing.view', 'View bills of material and manufacturing orders', NOW()),
  (gen_random_uuid()::text, 'manufacturing', 'bom.manage', 'manufacturing.bom.manage', 'Create and manage bill of material revisions', NOW()),
  (gen_random_uuid()::text, 'manufacturing', 'order.manage', 'manufacturing.order.manage', 'Create, release and cancel manufacturing orders', NOW()),
  (gen_random_uuid()::text, 'manufacturing', 'complete', 'manufacturing.complete', 'Complete manufacturing orders and post inventory', NOW())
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
      THEN ARRAY['manufacturing.view','manufacturing.bom.manage','manufacturing.order.manage','manufacturing.complete']::TEXT[]
    WHEN r."slug" IN ('purchase-manager', 'accountant', 'report-viewer')
      THEN ARRAY['manufacturing.view']::TEXT[]
    ELSE ARRAY[]::TEXT[]
  END
)
WHERE r."status" = TRUE
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
