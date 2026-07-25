-- Phase 9: customer/supplier ledgers, credit controls and atomic due settlements.
DO $$ BEGIN
  CREATE TYPE "PartyType" AS ENUM ('CUSTOMER', 'SUPPLIER');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
  CREATE TYPE "PartySettlementType" AS ENUM (
    'CUSTOMER_RECEIPT',
    'CUSTOMER_REFUND',
    'SUPPLIER_PAYMENT',
    'SUPPLIER_REFUND',
    'ADJUSTMENT'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

ALTER TABLE "Customer"
  ADD COLUMN IF NOT EXISTS "openingBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "creditLimit" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "paymentTermsDays" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Supplier"
  ADD COLUMN IF NOT EXISTS "openingBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS "creditLimit" DECIMAL(12,2),
  ADD COLUMN IF NOT EXISTS "paymentTermsDays" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS "PartySettlement" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "partyType" "PartyType" NOT NULL,
  "customerId" TEXT,
  "supplierId" TEXT,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "type" "PartySettlementType" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "impact" DECIMAL(12,2) NOT NULL,
  "appliedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "unappliedAmount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "paymentMethod" "PaymentMethod",
  "referenceNo" TEXT,
  "note" TEXT,
  "effectiveAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PartySettlement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PartySettlement_exactly_one_party_check" CHECK (
    ("partyType" = 'CUSTOMER' AND "customerId" IS NOT NULL AND "supplierId" IS NULL)
    OR
    ("partyType" = 'SUPPLIER' AND "supplierId" IS NOT NULL AND "customerId" IS NULL)
  ),
  CONSTRAINT "PartySettlement_amount_positive_check" CHECK ("amount" > 0),
  CONSTRAINT "PartySettlement_allocation_nonnegative_check" CHECK (
    "appliedAmount" >= 0 AND "unappliedAmount" >= 0
  )
);

CREATE TABLE IF NOT EXISTS "PartySettlementAllocation" (
  "id" TEXT NOT NULL,
  "settlementId" TEXT NOT NULL,
  "saleId" TEXT,
  "purchaseId" TEXT,
  "amount" DECIMAL(12,2) NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PartySettlementAllocation_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PartySettlementAllocation_exactly_one_document_check" CHECK (
    ("saleId" IS NOT NULL AND "purchaseId" IS NULL)
    OR
    ("purchaseId" IS NOT NULL AND "saleId" IS NULL)
  ),
  CONSTRAINT "PartySettlementAllocation_amount_positive_check" CHECK ("amount" > 0)
);

ALTER TABLE "Payment"
  ADD COLUMN IF NOT EXISTS "partySettlementId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "PartySettlement_companyId_requestId_key"
  ON "PartySettlement"("companyId", "requestId");
CREATE INDEX IF NOT EXISTS "PartySettlement_companyId_partyType_effectiveAt_idx"
  ON "PartySettlement"("companyId", "partyType", "effectiveAt");
CREATE INDEX IF NOT EXISTS "PartySettlement_companyId_customerId_effectiveAt_idx"
  ON "PartySettlement"("companyId", "customerId", "effectiveAt");
CREATE INDEX IF NOT EXISTS "PartySettlement_companyId_supplierId_effectiveAt_idx"
  ON "PartySettlement"("companyId", "supplierId", "effectiveAt");
CREATE INDEX IF NOT EXISTS "PartySettlement_createdById_idx"
  ON "PartySettlement"("createdById");
CREATE INDEX IF NOT EXISTS "PartySettlementAllocation_settlementId_idx"
  ON "PartySettlementAllocation"("settlementId");
CREATE INDEX IF NOT EXISTS "PartySettlementAllocation_saleId_idx"
  ON "PartySettlementAllocation"("saleId");
CREATE INDEX IF NOT EXISTS "PartySettlementAllocation_purchaseId_idx"
  ON "PartySettlementAllocation"("purchaseId");
CREATE INDEX IF NOT EXISTS "Payment_companyId_partySettlementId_idx"
  ON "Payment"("companyId", "partySettlementId");

DO $$ BEGIN
  ALTER TABLE "PartySettlement" ADD CONSTRAINT "PartySettlement_companyId_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PartySettlement" ADD CONSTRAINT "PartySettlement_customerId_fkey"
    FOREIGN KEY ("customerId") REFERENCES "Customer"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PartySettlement" ADD CONSTRAINT "PartySettlement_supplierId_fkey"
    FOREIGN KEY ("supplierId") REFERENCES "Supplier"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PartySettlement" ADD CONSTRAINT "PartySettlement_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PartySettlementAllocation" ADD CONSTRAINT "PartySettlementAllocation_settlementId_fkey"
    FOREIGN KEY ("settlementId") REFERENCES "PartySettlement"("id") ON DELETE CASCADE ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PartySettlementAllocation" ADD CONSTRAINT "PartySettlementAllocation_saleId_fkey"
    FOREIGN KEY ("saleId") REFERENCES "Sale"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "PartySettlementAllocation" ADD CONSTRAINT "PartySettlementAllocation_purchaseId_fkey"
    FOREIGN KEY ("purchaseId") REFERENCES "Purchase"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
DO $$ BEGIN
  ALTER TABLE "Payment" ADD CONSTRAINT "Payment_partySettlementId_fkey"
    FOREIGN KEY ("partySettlementId") REFERENCES "PartySettlement"("id") ON DELETE SET NULL ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
