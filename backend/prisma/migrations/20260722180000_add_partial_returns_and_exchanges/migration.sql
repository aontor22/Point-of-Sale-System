-- Phase 7: atomic partial sale returns and product exchanges.
-- All identifiers remain TEXT because Prisma generates UUID values in the client.

ALTER TYPE "SaleStatus" ADD VALUE IF NOT EXISTS 'PARTIALLY_RETURNED';

DO $$ BEGIN
  CREATE TYPE "SaleReturnType" AS ENUM ('RETURN', 'EXCHANGE');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PaymentDirection" AS ENUM ('PAYMENT', 'REFUND');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Sale"
  ADD COLUMN IF NOT EXISTS "originalGrandTotal" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "netSubtotal" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "netDiscount" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "netTax" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "netShipping" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "returnCreditTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "exchangeChargeTotal" DECIMAL(12,2) NOT NULL DEFAULT 0;

ALTER TABLE "SaleItem"
  ADD COLUMN IF NOT EXISTS "returnedQuantity" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Payment"
  ADD COLUMN IF NOT EXISTS "direction" "PaymentDirection" NOT NULL DEFAULT 'PAYMENT',
  ADD COLUMN IF NOT EXISTS "saleReturnId" TEXT;

CREATE TABLE IF NOT EXISTS "SaleReturn" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "saleId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "type" "SaleReturnType" NOT NULL DEFAULT 'RETURN',
  "reason" TEXT NOT NULL,
  "returnedSubtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "shippingAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "returnAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "exchangeSubtotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "exchangeTax" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "exchangeAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "giftCardRefundAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "cashRefundAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "additionalPaymentAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "netAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "refundMethod" "PaymentMethod",
  "additionalPaymentMethod" "PaymentMethod",
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaleReturn_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SaleReturnItem" (
  "id" TEXT NOT NULL,
  "saleReturnId" TEXT NOT NULL,
  "saleItemId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "productBatchId" TEXT,
  "quantity" INTEGER NOT NULL,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "subtotal" DECIMAL(12,2) NOT NULL,
  "discountAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "shippingAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "refundAmount" DECIMAL(12,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaleReturnItem_pkey" PRIMARY KEY ("id")
);

CREATE TABLE IF NOT EXISTS "SaleExchangeItem" (
  "id" TEXT NOT NULL,
  "saleReturnId" TEXT NOT NULL,
  "productId" TEXT NOT NULL,
  "productBatchId" TEXT,
  "batchNo" TEXT,
  "quantity" INTEGER NOT NULL,
  "unitPrice" DECIMAL(12,2) NOT NULL,
  "subtotal" DECIMAL(12,2) NOT NULL,
  "taxAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "total" DECIMAL(12,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SaleExchangeItem_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "SaleReturn_companyId_requestId_key"
  ON "SaleReturn"("companyId", "requestId");
CREATE INDEX IF NOT EXISTS "SaleReturn_companyId_saleId_createdAt_idx"
  ON "SaleReturn"("companyId", "saleId", "createdAt");
CREATE UNIQUE INDEX IF NOT EXISTS "SaleReturnItem_saleReturnId_saleItemId_key"
  ON "SaleReturnItem"("saleReturnId", "saleItemId");
CREATE INDEX IF NOT EXISTS "SaleReturnItem_productId_idx"
  ON "SaleReturnItem"("productId");
CREATE INDEX IF NOT EXISTS "SaleExchangeItem_saleReturnId_idx"
  ON "SaleExchangeItem"("saleReturnId");
CREATE INDEX IF NOT EXISTS "SaleExchangeItem_productId_idx"
  ON "SaleExchangeItem"("productId");
CREATE INDEX IF NOT EXISTS "Payment_companyId_saleReturnId_idx"
  ON "Payment"("companyId", "saleReturnId");

DO $$ BEGIN
  ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_saleId_fkey"
    FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "SaleReturn" ADD CONSTRAINT "SaleReturn_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SaleReturnItem" ADD CONSTRAINT "SaleReturnItem_saleReturnId_fkey"
    FOREIGN KEY ("saleReturnId") REFERENCES "SaleReturn"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "SaleReturnItem" ADD CONSTRAINT "SaleReturnItem_saleItemId_fkey"
    FOREIGN KEY ("saleItemId") REFERENCES "SaleItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "SaleReturnItem" ADD CONSTRAINT "SaleReturnItem_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "SaleReturnItem" ADD CONSTRAINT "SaleReturnItem_productBatchId_fkey"
    FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "SaleExchangeItem" ADD CONSTRAINT "SaleExchangeItem_saleReturnId_fkey"
    FOREIGN KEY ("saleReturnId") REFERENCES "SaleReturn"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "SaleExchangeItem" ADD CONSTRAINT "SaleExchangeItem_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "SaleExchangeItem" ADD CONSTRAINT "SaleExchangeItem_productBatchId_fkey"
    FOREIGN KEY ("productBatchId") REFERENCES "ProductBatch"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  ALTER TABLE "Payment" ADD CONSTRAINT "Payment_saleReturnId_fkey"
    FOREIGN KEY ("saleReturnId") REFERENCES "SaleReturn"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
