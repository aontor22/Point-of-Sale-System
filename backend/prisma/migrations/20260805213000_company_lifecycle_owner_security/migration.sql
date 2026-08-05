-- Phase 15D: explicit company ownership and revocable authentication sessions.
-- This migration is additive and preserves existing companies, users and transactions.

ALTER TABLE "User"
  ADD COLUMN IF NOT EXISTS "authVersion" INTEGER NOT NULL DEFAULT 0;

ALTER TABLE "Company"
  ADD COLUMN IF NOT EXISTS "ownerUserId" TEXT;

-- Backfill one deterministic owner per company from the oldest ADMIN account.
WITH ranked_admins AS (
  SELECT
    u."id",
    u."companyId",
    ROW_NUMBER() OVER (
      PARTITION BY u."companyId"
      ORDER BY u."createdAt" ASC, u."id" ASC
    ) AS row_number
  FROM "User" u
  WHERE u."companyId" IS NOT NULL
    AND u."roleType" = 'ADMIN'
)
UPDATE "Company" company_row
SET "ownerUserId" = ranked_admins."id"
FROM ranked_admins
WHERE ranked_admins."companyId" = company_row."id"
  AND ranked_admins.row_number = 1
  AND company_row."ownerUserId" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "Company_ownerUserId_key"
  ON "Company"("ownerUserId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Company_ownerUserId_fkey'
  ) THEN
    ALTER TABLE "Company"
      ADD CONSTRAINT "Company_ownerUserId_fkey"
      FOREIGN KEY ("ownerUserId")
      REFERENCES "User"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;
END $$;
