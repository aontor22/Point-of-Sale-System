-- Product batch / expiry / FIFO support
CREATE TABLE IF NOT EXISTS "ProductBatch" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "storeId" TEXT,
  "warehouseId" TEXT,
  "batchNo" TEXT NOT NULL,
  "quantity" INTEGER NOT NULL DEFAULT 0,
  "costPrice" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "sellingPrice" DECIMAL(12,2),
  "manufacturedDate" TIMESTAMP(3),
  "expiryDate" TIMESTAMP(3),
  "status" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ProductBatch_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ProductBatch_companyId_productId_idx" ON "ProductBatch" ("companyId", "productId");
CREATE INDEX IF NOT EXISTS "ProductBatch_companyId_expiryDate_idx" ON "ProductBatch" ("companyId", "expiryDate");
CREATE INDEX IF NOT EXISTS "ProductBatch_companyId_warehouseId_idx" ON "ProductBatch" ("companyId", "warehouseId");
CREATE INDEX IF NOT EXISTS "ProductBatch_companyId_storeId_idx" ON "ProductBatch" ("companyId", "storeId");
CREATE INDEX IF NOT EXISTS "ProductBatch_companyId_status_idx" ON "ProductBatch" ("companyId", "status");
CREATE INDEX IF NOT EXISTS "ProductBatch_company_product_batch_location_idx" ON "ProductBatch" ("companyId", "productId", "batchNo", "warehouseId", "storeId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ProductBatch_productId_fkey'
  ) THEN
    ALTER TABLE "ProductBatch" ADD CONSTRAINT "ProductBatch_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ProductBatch_storeId_fkey'
  ) THEN
    ALTER TABLE "ProductBatch" ADD CONSTRAINT "ProductBatch_storeId_fkey"
    FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'ProductBatch_warehouseId_fkey'
  ) THEN
    ALTER TABLE "ProductBatch" ADD CONSTRAINT "ProductBatch_warehouseId_fkey"
    FOREIGN KEY ("warehouseId") REFERENCES "Warehouse"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;

ALTER TABLE "SaleItem" ADD COLUMN IF NOT EXISTS "productBatchId" TEXT;
ALTER TABLE "PurchaseItem" ADD COLUMN IF NOT EXISTS "batchNo" TEXT;
ALTER TABLE "PurchaseItem" ADD COLUMN IF NOT EXISTS "manufacturedDate" TIMESTAMP(3);
ALTER TABLE "PurchaseItem" ADD COLUMN IF NOT EXISTS "expiryDate" TIMESTAMP(3);
ALTER TABLE "StockMovement" ADD COLUMN IF NOT EXISTS "productBatchId" TEXT;
ALTER TABLE "StockAdjustment" ADD COLUMN IF NOT EXISTS "productBatchId" TEXT;
ALTER TABLE "StockTransferItem" ADD COLUMN IF NOT EXISTS "productBatchId" TEXT;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'SaleItem_productBatchId_fkey'
  ) THEN
    ALTER TABLE "SaleItem" ADD CONSTRAINT "SaleItem_productBatchId_fkey"
    FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'StockMovement_productBatchId_fkey'
  ) THEN
    ALTER TABLE "StockMovement" ADD CONSTRAINT "StockMovement_productBatchId_fkey"
    FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'StockAdjustment_productBatchId_fkey'
  ) THEN
    ALTER TABLE "StockAdjustment" ADD CONSTRAINT "StockAdjustment_productBatchId_fkey"
    FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'StockTransferItem_productBatchId_fkey'
  ) THEN
    ALTER TABLE "StockTransferItem" ADD CONSTRAINT "StockTransferItem_productBatchId_fkey"
    FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
  END IF;
END $$;
