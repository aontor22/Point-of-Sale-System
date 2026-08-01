-- Phase 14E correction: preserve the exact finished-stock state that existed
-- before each production run so reversal never reconstructs costs from rounded
-- weighted averages.

ALTER TABLE "ManufacturingCompletion"
  ADD COLUMN "outputBatchQuantityBefore" INTEGER,
  ADD COLUMN "outputBatchCostBefore" DECIMAL(12,2),
  ADD COLUMN "finishedProductQuantityBefore" INTEGER,
  ADD COLUMN "finishedProductCostBefore" DECIMAL(12,2);

ALTER TABLE "ManufacturingCompletion"
  ADD CONSTRAINT "ManufacturingCompletion_pre_state_check" CHECK (
    (
      "outputBatchQuantityBefore" IS NULL
      AND "outputBatchCostBefore" IS NULL
      AND "finishedProductQuantityBefore" IS NULL
      AND "finishedProductCostBefore" IS NULL
    )
    OR
    (
      "outputBatchQuantityBefore" IS NOT NULL
      AND "outputBatchCostBefore" IS NOT NULL
      AND "finishedProductQuantityBefore" IS NOT NULL
      AND "finishedProductCostBefore" IS NOT NULL
      AND "outputBatchQuantityAfter" IS NOT NULL
      AND "outputBatchCostAfter" IS NOT NULL
      AND "finishedProductQuantityAfter" IS NOT NULL
      AND "finishedProductCostAfter" IS NOT NULL
      AND "outputBatchQuantityBefore" >= 0
      AND "outputBatchCostBefore" >= 0
      AND "finishedProductQuantityBefore" >= 0
      AND "finishedProductCostBefore" >= 0
      AND "outputBatchQuantityAfter" = "outputBatchQuantityBefore" + "quantity"
      AND "finishedProductQuantityAfter" = "finishedProductQuantityBefore" + "quantity"
    )
  );
