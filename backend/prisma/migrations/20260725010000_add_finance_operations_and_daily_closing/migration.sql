-- Phase 10: cash registers, atomic bank movements, double-entry journals and daily closing.
DO $$ BEGIN CREATE TYPE "CashSessionStatus" AS ENUM ('OPEN','CLOSED'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "CashMovementType" AS ENUM ('CASH_IN','CASH_OUT','JOURNAL','ADJUSTMENT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "JournalEntryStatus" AS ENUM ('DRAFT','POSTED','VOID'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "JournalAccountType" AS ENUM ('CASH','BANK','RECEIVABLE','PAYABLE','REVENUE','EXPENSE','EQUITY','INVENTORY','COGS','OTHER'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN CREATE TYPE "BankTransactionType" AS ENUM ('OPENING','DEPOSIT','WITHDRAWAL','TRANSFER_IN','TRANSFER_OUT','JOURNAL','ADJUSTMENT'); EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "MoneyTransfer"
  ADD COLUMN IF NOT EXISTS "requestId" TEXT,
  ADD COLUMN IF NOT EXISTS "requestHash" TEXT,
  ADD COLUMN IF NOT EXISTS "completedAt" TIMESTAMP(3);
CREATE UNIQUE INDEX IF NOT EXISTS "MoneyTransfer_companyId_requestId_key" ON "MoneyTransfer"("companyId","requestId");

CREATE TABLE IF NOT EXISTS "CashRegister" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "storeId" TEXT,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "openingFloat" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "status" BOOLEAN NOT NULL DEFAULT TRUE,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashRegister_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CashRegister_companyId_code_key" ON "CashRegister"("companyId","code");
CREATE INDEX IF NOT EXISTS "CashRegister_companyId_status_idx" ON "CashRegister"("companyId","status");
CREATE INDEX IF NOT EXISTS "CashRegister_companyId_storeId_idx" ON "CashRegister"("companyId","storeId");

CREATE TABLE IF NOT EXISTS "CashRegisterSession" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "cashRegisterId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "closeRequestId" TEXT,
  "businessDate" DATE NOT NULL,
  "status" "CashSessionStatus" NOT NULL DEFAULT 'OPEN',
  "openingCash" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "expectedCash" DECIMAL(12,2),
  "countedCash" DECIMAL(12,2),
  "variance" DECIMAL(12,2),
  "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "closedAt" TIMESTAMP(3),
  "openedById" TEXT,
  "closedById" TEXT,
  "note" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashRegisterSession_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "CashRegisterSession_companyId_requestId_key" ON "CashRegisterSession"("companyId","requestId");
CREATE UNIQUE INDEX IF NOT EXISTS "CashRegisterSession_companyId_closeRequestId_key" ON "CashRegisterSession"("companyId","closeRequestId");
CREATE INDEX IF NOT EXISTS "CashRegisterSession_companyId_status_openedAt_idx" ON "CashRegisterSession"("companyId","status","openedAt");
CREATE INDEX IF NOT EXISTS "CashRegisterSession_cashRegisterId_businessDate_idx" ON "CashRegisterSession"("cashRegisterId","businessDate");
CREATE UNIQUE INDEX IF NOT EXISTS "CashRegisterSession_one_open_per_register_idx" ON "CashRegisterSession"("cashRegisterId") WHERE "status"='OPEN';

CREATE TABLE IF NOT EXISTS "CashMovement" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "cashSessionId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "type" "CashMovementType" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "impact" DECIMAL(12,2) NOT NULL,
  "referenceType" TEXT,
  "referenceId" TEXT,
  "note" TEXT,
  "occurredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CashMovement_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CashMovement_amount_positive_check" CHECK ("amount" > 0),
  CONSTRAINT "CashMovement_impact_nonzero_check" CHECK ("impact" <> 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "CashMovement_companyId_requestId_key" ON "CashMovement"("companyId","requestId");
CREATE INDEX IF NOT EXISTS "CashMovement_companyId_cashSessionId_occurredAt_idx" ON "CashMovement"("companyId","cashSessionId","occurredAt");

CREATE TABLE IF NOT EXISTS "BankTransaction" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "bankAccountId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "type" "BankTransactionType" NOT NULL,
  "amount" DECIMAL(12,2) NOT NULL,
  "impact" DECIMAL(12,2) NOT NULL,
  "balanceAfter" DECIMAL(12,2) NOT NULL,
  "sourceType" TEXT,
  "sourceId" TEXT,
  "note" TEXT,
  "transactionAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankTransaction_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "BankTransaction_amount_positive_check" CHECK ("amount" > 0),
  CONSTRAINT "BankTransaction_impact_nonzero_check" CHECK ("impact" <> 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "BankTransaction_companyId_requestId_key" ON "BankTransaction"("companyId","requestId");
CREATE INDEX IF NOT EXISTS "BankTransaction_companyId_bankAccountId_transactionAt_idx" ON "BankTransaction"("companyId","bankAccountId","transactionAt");

CREATE TABLE IF NOT EXISTS "JournalEntry" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "entryNo" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "entryDate" TIMESTAMP(3) NOT NULL,
  "description" TEXT NOT NULL,
  "status" "JournalEntryStatus" NOT NULL DEFAULT 'DRAFT',
  "sourceType" TEXT,
  "sourceId" TEXT,
  "totalDebit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "totalCredit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "postedAt" TIMESTAMP(3),
  "postedById" TEXT,
  "voidedAt" TIMESTAMP(3),
  "voidedById" TEXT,
  "reversalOfId" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JournalEntry_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JournalEntry_balanced_totals_check" CHECK ("totalDebit" = "totalCredit" AND "totalDebit" > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS "JournalEntry_companyId_entryNo_key" ON "JournalEntry"("companyId","entryNo");
CREATE UNIQUE INDEX IF NOT EXISTS "JournalEntry_companyId_requestId_key" ON "JournalEntry"("companyId","requestId");
CREATE INDEX IF NOT EXISTS "JournalEntry_companyId_status_entryDate_idx" ON "JournalEntry"("companyId","status","entryDate");
CREATE INDEX IF NOT EXISTS "JournalEntry_companyId_sourceType_sourceId_idx" ON "JournalEntry"("companyId","sourceType","sourceId");

CREATE TABLE IF NOT EXISTS "JournalLine" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "journalEntryId" TEXT NOT NULL,
  "accountType" "JournalAccountType" NOT NULL,
  "accountCode" TEXT NOT NULL,
  "accountName" TEXT NOT NULL,
  "bankAccountId" TEXT,
  "cashSessionId" TEXT,
  "debit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "credit" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "memo" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "JournalLine_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "JournalLine_one_side_check" CHECK (("debit" > 0 AND "credit" = 0) OR ("credit" > 0 AND "debit" = 0)),
  CONSTRAINT "JournalLine_target_check" CHECK (
    ("accountType"='BANK' AND "bankAccountId" IS NOT NULL AND "cashSessionId" IS NULL)
    OR ("accountType"='CASH' AND "cashSessionId" IS NOT NULL AND "bankAccountId" IS NULL)
    OR ("accountType" NOT IN ('BANK','CASH') AND "bankAccountId" IS NULL AND "cashSessionId" IS NULL)
  )
);
CREATE INDEX IF NOT EXISTS "JournalLine_companyId_accountType_accountCode_idx" ON "JournalLine"("companyId","accountType","accountCode");
CREATE INDEX IF NOT EXISTS "JournalLine_journalEntryId_idx" ON "JournalLine"("journalEntryId");

CREATE TABLE IF NOT EXISTS "DailyClosing" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "cashSessionId" TEXT NOT NULL,
  "cashRegisterId" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "businessDate" DATE NOT NULL,
  "openingCash" DECIMAL(12,2) NOT NULL,
  "cashSales" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "cashRefunds" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "cashIncome" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "cashExpenses" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "manualCashIn" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "manualCashOut" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "expectedCash" DECIMAL(12,2) NOT NULL,
  "countedCash" DECIMAL(12,2) NOT NULL,
  "variance" DECIMAL(12,2) NOT NULL,
  "nonCashSales" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "totalSales" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "snapshot" JSONB NOT NULL DEFAULT '{}',
  "note" TEXT,
  "closedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DailyClosing_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "DailyClosing_cashSessionId_key" ON "DailyClosing"("cashSessionId");
CREATE UNIQUE INDEX IF NOT EXISTS "DailyClosing_companyId_requestId_key" ON "DailyClosing"("companyId","requestId");
CREATE INDEX IF NOT EXISTS "DailyClosing_companyId_businessDate_idx" ON "DailyClosing"("companyId","businessDate");
CREATE INDEX IF NOT EXISTS "DailyClosing_companyId_cashRegisterId_businessDate_idx" ON "DailyClosing"("companyId","cashRegisterId","businessDate");

DO $$ BEGIN ALTER TABLE "CashRegister" ADD CONSTRAINT "CashRegister_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashRegister" ADD CONSTRAINT "CashRegister_storeId_fkey" FOREIGN KEY ("storeId") REFERENCES "Store"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashRegister" ADD CONSTRAINT "CashRegister_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashRegisterSession" ADD CONSTRAINT "CashRegisterSession_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashRegisterSession" ADD CONSTRAINT "CashRegisterSession_cashRegisterId_fkey" FOREIGN KEY ("cashRegisterId") REFERENCES "CashRegister"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashRegisterSession" ADD CONSTRAINT "CashRegisterSession_openedById_fkey" FOREIGN KEY ("openedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashRegisterSession" ADD CONSTRAINT "CashRegisterSession_closedById_fkey" FOREIGN KEY ("closedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_cashSessionId_fkey" FOREIGN KEY ("cashSessionId") REFERENCES "CashRegisterSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "CashMovement" ADD CONSTRAINT "CashMovement_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "BankTransaction" ADD CONSTRAINT "BankTransaction_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "BankTransaction" ADD CONSTRAINT "BankTransaction_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "BankTransaction" ADD CONSTRAINT "BankTransaction_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_postedById_fkey" FOREIGN KEY ("postedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_voidedById_fkey" FOREIGN KEY ("voidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalEntry" ADD CONSTRAINT "JournalEntry_reversalOfId_fkey" FOREIGN KEY ("reversalOfId") REFERENCES "JournalEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_journalEntryId_fkey" FOREIGN KEY ("journalEntryId") REFERENCES "JournalEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_bankAccountId_fkey" FOREIGN KEY ("bankAccountId") REFERENCES "BankAccount"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "JournalLine" ADD CONSTRAINT "JournalLine_cashSessionId_fkey" FOREIGN KEY ("cashSessionId") REFERENCES "CashRegisterSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "DailyClosing" ADD CONSTRAINT "DailyClosing_companyId_fkey" FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "DailyClosing" ADD CONSTRAINT "DailyClosing_cashSessionId_fkey" FOREIGN KEY ("cashSessionId") REFERENCES "CashRegisterSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "DailyClosing" ADD CONSTRAINT "DailyClosing_cashRegisterId_fkey" FOREIGN KEY ("cashRegisterId") REFERENCES "CashRegister"("id") ON DELETE RESTRICT ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
DO $$ BEGIN ALTER TABLE "DailyClosing" ADD CONSTRAINT "DailyClosing_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE; EXCEPTION WHEN duplicate_object THEN NULL; END $$;
