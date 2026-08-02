-- Automatic source postings use the company chart-of-account CASH/BANK buckets
-- without moving a specific cash session or bank account. Physical targets stay
-- optional at the database layer and are still required by manual-journal
-- validation whenever a manual line is intended to move physical money.
ALTER TABLE "JournalLine"
  DROP CONSTRAINT IF EXISTS "JournalLine_target_check";

ALTER TABLE "JournalLine"
  ADD CONSTRAINT "JournalLine_target_check" CHECK (
    ("accountType" = 'BANK' AND "cashSessionId" IS NULL)
    OR ("accountType" = 'CASH' AND "bankAccountId" IS NULL)
    OR (
      "accountType" NOT IN ('BANK', 'CASH')
      AND "bankAccountId" IS NULL
      AND "cashSessionId" IS NULL
    )
  );
