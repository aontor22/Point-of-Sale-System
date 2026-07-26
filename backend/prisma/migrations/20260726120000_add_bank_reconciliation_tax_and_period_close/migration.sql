DO $$ BEGIN
  CREATE TYPE "TaxCodeType" AS ENUM ('OUTPUT_VAT','INPUT_VAT','WITHHOLDING','OTHER');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "BankReconciliationStatus" AS ENUM ('DRAFT','COMPLETED','VOIDED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN
  CREATE TYPE "BankStatementLineStatus" AS ENUM ('UNMATCHED','MATCHED','IGNORED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "FiscalPeriod" ADD COLUMN IF NOT EXISTS "closingJournalId" TEXT;
ALTER TABLE "FiscalPeriod" ADD COLUMN IF NOT EXISTS "retainedEarningsJournalId" TEXT;
ALTER TABLE "FiscalPeriod" ADD COLUMN IF NOT EXISTS "closedNetIncome" DECIMAL(12,2);
ALTER TABLE "FiscalPeriod" ADD COLUMN IF NOT EXISTS "closeSnapshot" JSONB;

CREATE TABLE IF NOT EXISTS "TaxCode" (
  "id" TEXT PRIMARY KEY,
  "companyId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "type" "TaxCodeType" NOT NULL,
  "rate" DECIMAL(7,4) NOT NULL DEFAULT 0,
  "inclusive" BOOLEAN NOT NULL DEFAULT FALSE,
  "accountId" TEXT NOT NULL,
  "active" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "TaxCode_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE,
  CONSTRAINT "TaxCode_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "ChartOfAccount"("id") ON DELETE RESTRICT
);
CREATE UNIQUE INDEX IF NOT EXISTS "TaxCode_companyId_code_key" ON "TaxCode"("companyId","code");
CREATE INDEX IF NOT EXISTS "TaxCode_companyId_type_active_idx" ON "TaxCode"("companyId","type","active");
CREATE INDEX IF NOT EXISTS "TaxCode_companyId_accountId_idx" ON "TaxCode"("companyId","accountId");

CREATE TABLE IF NOT EXISTS "BankReconciliation" (
  "id" TEXT PRIMARY KEY,
  "companyId" TEXT NOT NULL,
  "bankAccountId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "statementStartDate" DATE NOT NULL,
  "statementEndDate" DATE NOT NULL,
  "statementOpeningBalance" DECIMAL(12,2) NOT NULL,
  "statementClosingBalance" DECIMAL(12,2) NOT NULL,
  "bookBalance" DECIMAL(12,2),
  "adjustedStatementBalance" DECIMAL(12,2),
  "difference" DECIMAL(12,2),
  "status" "BankReconciliationStatus" NOT NULL DEFAULT 'DRAFT',
  "completedAt" TIMESTAMP(3),
  "completedById" TEXT,
  "note" TEXT,
  "snapshot" JSONB,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankReconciliation_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE,
  CONSTRAINT "BankReconciliation_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "BankAccount"("id") ON DELETE RESTRICT,
  CONSTRAINT "BankReconciliation_date_check" CHECK ("statementEndDate" >= "statementStartDate")
);
CREATE UNIQUE INDEX IF NOT EXISTS "BankReconciliation_companyId_requestId_key" ON "BankReconciliation"("companyId","requestId");
CREATE INDEX IF NOT EXISTS "BankReconciliation_companyId_bankAccountId_statementEndDate_idx" ON "BankReconciliation"("companyId","bankAccountId","statementEndDate");
CREATE INDEX IF NOT EXISTS "BankReconciliation_companyId_status_statementEndDate_idx" ON "BankReconciliation"("companyId","status","statementEndDate");

CREATE TABLE IF NOT EXISTS "BankStatementLine" (
  "id" TEXT PRIMARY KEY,
  "companyId" TEXT NOT NULL,
  "bankReconciliationId" TEXT NOT NULL,
  "matchedBankTransactionId" TEXT,
  "lineNo" INTEGER NOT NULL,
  "transactionDate" DATE NOT NULL,
  "reference" TEXT,
  "description" TEXT,
  "amount" DECIMAL(12,2) NOT NULL,
  "status" "BankStatementLineStatus" NOT NULL DEFAULT 'UNMATCHED',
  "matchNote" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankStatementLine_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE,
  CONSTRAINT "BankStatementLine_bankReconciliationId_fkey" FOREIGN KEY ("bankReconciliationId") REFERENCES "BankReconciliation"("id") ON DELETE CASCADE,
  CONSTRAINT "BankStatementLine_matchedBankTransactionId_fkey" FOREIGN KEY ("matchedBankTransactionId") REFERENCES "BankTransaction"("id") ON DELETE SET NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "BankStatementLine_reconciliation_line_key" ON "BankStatementLine"("bankReconciliationId","lineNo");
CREATE INDEX IF NOT EXISTS "BankStatementLine_companyId_status_transactionDate_idx" ON "BankStatementLine"("companyId","status","transactionDate");
CREATE INDEX IF NOT EXISTS "BankStatementLine_matchedBankTransactionId_idx" ON "BankStatementLine"("matchedBankTransactionId");
