-- Phase 14D: partial manufacturing completion and per-run material traceability.
CREATE TABLE "ManufacturingCompletion" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "manufacturingOrderId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "quantity" INTEGER NOT NULL,
  "materialCost" DECIMAL(14,2) NOT NULL,
  "unitCost" DECIMAL(14,4) NOT NULL,
  "productBatchId" TEXT NOT NULL,
  "outputBatchNo" TEXT NOT NULL,
  "statusAfter" "ManufacturingOrderStatus" NOT NULL,
  "manufacturedDate" TIMESTAMP(3) NOT NULL,
  "expiryDate" TIMESTAMP(3),
  "completedById" TEXT,
  "completedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManufacturingCompletion_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ManufacturingCompletion_sequence_positive_check" CHECK ("sequence" > 0),
  CONSTRAINT "ManufacturingCompletion_quantity_positive_check" CHECK ("quantity" > 0),
  CONSTRAINT "ManufacturingCompletion_cost_non_negative_check" CHECK ("materialCost" >= 0 AND "unitCost" >= 0)
);

CREATE TABLE "ManufacturingCompletionMaterial" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "manufacturingCompletionId" TEXT NOT NULL,
  "manufacturingMaterialId" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL,
  "unitCost" DECIMAL(14,4) NOT NULL,
  "totalCost" DECIMAL(14,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManufacturingCompletionMaterial_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ManufacturingCompletionMaterial_quantity_positive_check" CHECK ("quantity" > 0),
  CONSTRAINT "ManufacturingCompletionMaterial_cost_non_negative_check" CHECK ("unitCost" >= 0 AND "totalCost" >= 0)
);

CREATE UNIQUE INDEX "ManufacturingCompletion_companyId_requestId_key"
  ON "ManufacturingCompletion"("companyId", "requestId");
CREATE UNIQUE INDEX "ManufacturingCompletion_order_sequence_key"
  ON "ManufacturingCompletion"("manufacturingOrderId", "sequence");
CREATE INDEX "ManufacturingCompletion_companyId_order_completedAt_idx"
  ON "ManufacturingCompletion"("companyId", "manufacturingOrderId", "completedAt");
CREATE INDEX "ManufacturingCompletion_companyId_batch_completedAt_idx"
  ON "ManufacturingCompletion"("companyId", "productBatchId", "completedAt");

CREATE UNIQUE INDEX "ManufacturingCompletionMaterial_completion_material_key"
  ON "ManufacturingCompletionMaterial"("manufacturingCompletionId", "manufacturingMaterialId");
CREATE INDEX "ManufacturingCompletionMaterial_companyId_completion_idx"
  ON "ManufacturingCompletionMaterial"("companyId", "manufacturingCompletionId");
CREATE INDEX "ManufacturingCompletionMaterial_companyId_material_idx"
  ON "ManufacturingCompletionMaterial"("companyId", "manufacturingMaterialId");

ALTER TABLE "ManufacturingCompletion"
  ADD CONSTRAINT "ManufacturingCompletion_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingCompletion_order_fkey" FOREIGN KEY ("manufacturingOrderId") REFERENCES "ManufacturingOrder"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingCompletion_productBatchId_fkey" FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingCompletion_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ManufacturingCompletionMaterial"
  ADD CONSTRAINT "ManufacturingCompletionMaterial_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingCompletionMaterial_completion_fkey" FOREIGN KEY ("manufacturingCompletionId") REFERENCES "ManufacturingCompletion"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingCompletionMaterial_material_fkey" FOREIGN KEY ("manufacturingMaterialId") REFERENCES "ManufacturingMaterial"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
