DO $$ BEGIN
  CREATE TYPE "AccountCategory" AS ENUM ('ASSET','LIABILITY','EQUITY','REVENUE','EXPENSE');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "AccountNormalBalance" AS ENUM ('DEBIT','CREDIT');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "FiscalPeriodStatus" AS ENUM ('OPEN','CLOSED','LOCKED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE TABLE IF NOT EXISTS "ChartOfAccount" (
  "id" TEXT PRIMARY KEY,
  "companyId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "category" "AccountCategory" NOT NULL,
  "normalBalance" "AccountNormalBalance" NOT NULL,
  "accountType" "JournalAccountType" NOT NULL DEFAULT 'OTHER',
  "systemKey" TEXT,
  "description" TEXT,
  "parentId" TEXT,
  "allowManual" BOOLEAN NOT NULL DEFAULT TRUE,
  "active" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ChartOfAccount_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE,
  CONSTRAINT "ChartOfAccount_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "ChartOfAccount"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "ChartOfAccount_companyId_code_key" ON "ChartOfAccount"("companyId","code");
CREATE UNIQUE INDEX IF NOT EXISTS "ChartOfAccount_companyId_systemKey_key" ON "ChartOfAccount"("companyId","systemKey");
CREATE INDEX IF NOT EXISTS "ChartOfAccount_companyId_category_active_idx" ON "ChartOfAccount"("companyId","category","active");
CREATE INDEX IF NOT EXISTS "ChartOfAccount_companyId_parentId_idx" ON "ChartOfAccount"("companyId","parentId");

CREATE TABLE IF NOT EXISTS "FiscalPeriod" (
  "id" TEXT PRIMARY KEY,
  "companyId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "startDate" DATE NOT NULL,
  "endDate" DATE NOT NULL,
  "status" "FiscalPeriodStatus" NOT NULL DEFAULT 'OPEN',
  "closedAt" TIMESTAMP(3),
  "closedById" TEXT,
  "lockedAt" TIMESTAMP(3),
  "lockedById" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "FiscalPeriod_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE,
  CONSTRAINT "FiscalPeriod_date_check" CHECK ("endDate" >= "startDate")
);
CREATE UNIQUE INDEX IF NOT EXISTS "FiscalPeriod_companyId_name_key" ON "FiscalPeriod"("companyId","name");
CREATE INDEX IF NOT EXISTS "FiscalPeriod_companyId_status_startDate_endDate_idx" ON "FiscalPeriod"("companyId","status","startDate","endDate");
CREATE UNIQUE INDEX IF NOT EXISTS "FiscalPeriod_company_date_range_key" ON "FiscalPeriod"("companyId","startDate","endDate");

ALTER TABLE "JournalEntry" ADD COLUMN IF NOT EXISTS "sourceKey" TEXT;
ALTER TABLE "JournalEntry" ADD COLUMN IF NOT EXISTS "isAutomatic" BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE "JournalEntry" ADD COLUMN IF NOT EXISTS "fiscalPeriodId" TEXT;
ALTER TABLE "JournalLine" ADD COLUMN IF NOT EXISTS "accountId" TEXT;

DO $$ BEGIN
  ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_fiscalPeriodId_fkey" FOREIGN KEY ("fiscalPeriodId") REFERENCES "FiscalPeriod"("id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ChartOfAccount"("id") ON DELETE RESTRICT;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "JournalEntry_companyId_sourceKey_key" ON "JournalEntry"("companyId","sourceKey");
CREATE INDEX IF NOT EXISTS "JournalEntry_companyId_fiscalPeriodId_status_idx" ON "JournalEntry"("companyId","fiscalPeriodId","status");
CREATE INDEX IF NOT EXISTS "JournalLine_companyId_accountId_idx" ON "JournalLine"("companyId","accountId");
