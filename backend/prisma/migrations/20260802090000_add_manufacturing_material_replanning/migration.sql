-- Phase 14F: immutable, idempotent manufacturing material replanning.

ALTER TABLE "ManufacturingMaterial"
  ADD COLUMN "isActiveAllocation" BOOLEAN NOT NULL DEFAULT TRUE,
  ADD COLUMN "allocationRevision" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN "allocationPosition" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "ManufacturingMaterial"
  ADD CONSTRAINT "ManufacturingMaterial_allocation_revision_positive_check"
  CHECK ("allocationRevision" > 0),
  ADD CONSTRAINT "ManufacturingMaterial_allocation_position_non_negative_check"
  CHECK ("allocationPosition" >= 0);

CREATE INDEX "ManufacturingMaterial_companyId_order_active_idx"
  ON "ManufacturingMaterial"("companyId", "manufacturingOrderId", "isActiveAllocation");

CREATE TABLE "ManufacturingMaterialReplan" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "manufacturingOrderId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "sequence" INTEGER NOT NULL,
  "reason" TEXT NOT NULL,
  "beforePlan" JSONB NOT NULL,
  "afterPlan" JSONB NOT NULL,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ManufacturingMaterialReplan_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "ManufacturingMaterialReplan_sequence_positive_check" CHECK ("sequence" > 0),
  CONSTRAINT "ManufacturingMaterialReplan_request_id_check" CHECK (LENGTH("requestId") BETWEEN 8 AND 120),
  CONSTRAINT "ManufacturingMaterialReplan_reason_check" CHECK (LENGTH(BTRIM("reason")) BETWEEN 3 AND 2000),
  CONSTRAINT "ManufacturingMaterialReplan_plan_json_check" CHECK (
    JSONB_TYPEOF("beforePlan") = 'array'
    AND JSONB_TYPEOF("afterPlan") = 'array'
  )
);

CREATE UNIQUE INDEX "ManufacturingMaterialReplan_companyId_requestId_key"
  ON "ManufacturingMaterialReplan"("companyId", "requestId");
CREATE UNIQUE INDEX "ManufacturingMaterialReplan_order_sequence_key"
  ON "ManufacturingMaterialReplan"("manufacturingOrderId", "sequence");
CREATE INDEX "ManufacturingMaterialReplan_companyId_order_createdAt_idx"
  ON "ManufacturingMaterialReplan"("companyId", "manufacturingOrderId", "createdAt");

ALTER TABLE "ManufacturingMaterialReplan"
  ADD CONSTRAINT "ManufacturingMaterialReplan_companyId_fkey"
  FOREIGN KEY ("companyId") REFERENCES "Company"("id")
  ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingMaterialReplan_order_fkey"
  FOREIGN KEY ("manufacturingOrderId") REFERENCES "ManufacturingOrder"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "ManufacturingMaterialReplan_createdById_fkey"
  FOREIGN KEY ("createdById") REFERENCES "User"("id")
  ON DELETE SET NULL ON UPDATE CASCADE;
