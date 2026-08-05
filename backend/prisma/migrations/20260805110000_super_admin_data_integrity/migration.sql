-- Phase 15B: enforce Super Admin data integrity without deleting existing records.

-- Package codes become canonical and unique. Existing duplicates are retained with a deterministic ID suffix.
UPDATE "SuperAdminPackage"
SET "packageCode" = COALESCE(
  NULLIF(
    UPPER(
      TRIM(BOTH '-' FROM REGEXP_REPLACE(
        COALESCE(NULLIF(TRIM("packageCode"), ''), NULLIF(TRIM("packageName"), ''), 'PKG'),
        '[^A-Za-z0-9]+', '-', 'g'
      ))
    ),
    ''
  ),
  'PKG'
);

WITH ranked AS (
  SELECT "id", "packageCode",
    ROW_NUMBER() OVER (PARTITION BY "packageCode" ORDER BY "createdAt" ASC, "id" ASC) AS row_no
  FROM "SuperAdminPackage"
)
UPDATE "SuperAdminPackage" p
SET "packageCode" = p."packageCode" || '-' || UPPER(REPLACE(p."id", '-', ''))
FROM ranked r
WHERE p."id" = r."id" AND r.row_no > 1;

DROP INDEX IF EXISTS "SuperAdminPackage_packageCode_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "SuperAdminPackage_packageCode_key"
  ON "SuperAdminPackage"("packageCode");

-- Keep the user-facing domain while storing a canonical unique key.
ALTER TABLE "SuperAdminDomain"
  ADD COLUMN IF NOT EXISTS "normalizedDomain" TEXT;

WITH canonical AS (
  SELECT
    "id",
    LOWER(REGEXP_REPLACE(
      REGEXP_REPLACE(
        SPLIT_PART(
          SPLIT_PART(
            SPLIT_PART(
              SPLIT_PART(REGEXP_REPLACE(TRIM("domain"), '^https?://', '', 'i'), '/', 1),
              '?', 1
            ),
            '#', 1
          ),
          ':', 1
        ),
        '^www[.]', '', 'i'
      ),
      '[.]$', ''
    )) AS normalized,
    ROW_NUMBER() OVER (
      PARTITION BY LOWER(REGEXP_REPLACE(
        REGEXP_REPLACE(
          SPLIT_PART(
            SPLIT_PART(
              SPLIT_PART(
                SPLIT_PART(REGEXP_REPLACE(TRIM("domain"), '^https?://', '', 'i'), '/', 1),
                '?', 1
              ),
              '#', 1
            ),
            ':', 1
          ),
          '^www[.]', '', 'i'
        ),
        '[.]$', ''
      ))
      ORDER BY "createdAt" ASC, "id" ASC
    ) AS row_no
  FROM "SuperAdminDomain"
)
UPDATE "SuperAdminDomain" d
SET "normalizedDomain" = CASE WHEN c.row_no = 1 AND c.normalized <> '' THEN c.normalized ELSE NULL END
FROM canonical c
WHERE d."id" = c."id";

DROP INDEX IF EXISTS "SuperAdminDomain_domain_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "SuperAdminDomain_normalizedDomain_key"
  ON "SuperAdminDomain"("normalizedDomain");

-- Transaction identifiers become canonical and unique; relation and subscription fields are added safely.
ALTER TABLE "SuperAdminPurchaseTransaction"
  ADD COLUMN IF NOT EXISTS "companyId" TEXT,
  ADD COLUMN IF NOT EXISTS "packageId" TEXT,
  ADD COLUMN IF NOT EXISTS "billingCycle" TEXT NOT NULL DEFAULT 'Monthly',
  ADD COLUMN IF NOT EXISTS "autoRenew" BOOLEAN NOT NULL DEFAULT FALSE;

UPDATE "SuperAdminPurchaseTransaction"
SET "transactionNo" = UPPER(COALESCE(NULLIF(TRIM("transactionNo"), ''), 'TXN-' || REPLACE("id", '-', '')));

WITH ranked AS (
  SELECT "id", "transactionNo",
    ROW_NUMBER() OVER (PARTITION BY "transactionNo" ORDER BY "createdAt" ASC, "id" ASC) AS row_no
  FROM "SuperAdminPurchaseTransaction"
)
UPDATE "SuperAdminPurchaseTransaction" t
SET "transactionNo" = t."transactionNo" || '-' || UPPER(REPLACE(t."id", '-', ''))
FROM ranked r
WHERE t."id" = r."id" AND r.row_no > 1;

DROP INDEX IF EXISTS "SuperAdminPurchaseTransaction_transactionNo_idx";
CREATE UNIQUE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_transactionNo_key"
  ON "SuperAdminPurchaseTransaction"("transactionNo");

-- Backfill only unambiguous company-name matches, including soft-deleted companies, so historical rows remain isolatable by ID.
WITH unique_company_names AS (
  SELECT LOWER(TRIM(c."name")) AS normalized_name, MIN(c."id") AS company_id
  FROM "Company" c
  GROUP BY LOWER(TRIM(c."name"))
  HAVING COUNT(*) = 1
)
UPDATE "SuperAdminPurchaseTransaction" t
SET "companyId" = u.company_id
FROM unique_company_names u
WHERE t."companyId" IS NULL AND LOWER(TRIM(t."companyName")) = u.normalized_name;

-- Backfill only unambiguous package-name matches.
WITH unique_package_names AS (
  SELECT LOWER(TRIM("packageName")) AS normalized_name, MIN("id") AS package_id
  FROM "SuperAdminPackage"
  GROUP BY LOWER(TRIM("packageName"))
  HAVING COUNT(*) = 1
)
UPDATE "SuperAdminPurchaseTransaction" t
SET "packageId" = u.package_id
FROM unique_package_names u
WHERE t."packageId" IS NULL AND LOWER(TRIM(t."packageName")) = u.normalized_name;

-- Relation targets are authoritative; synchronize legacy display snapshots after backfill.
UPDATE "SuperAdminPurchaseTransaction" t
SET "companyName" = c."name"
FROM "Company" c
WHERE t."companyId" = c."id";

UPDATE "SuperAdminPurchaseTransaction" t
SET
  "packageName" = p."packageName",
  "billingCycle" = COALESCE(NULLIF(TRIM(p."billingCycle"), ''), 'Monthly')
FROM "SuperAdminPackage" p
WHERE t."packageId" = p."id";

CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_companyId_idx"
  ON "SuperAdminPurchaseTransaction"("companyId");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_packageId_idx"
  ON "SuperAdminPurchaseTransaction"("packageId");

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SuperAdminPurchaseTransaction_companyId_fkey') THEN
    ALTER TABLE "SuperAdminPurchaseTransaction"
      ADD CONSTRAINT "SuperAdminPurchaseTransaction_companyId_fkey"
      FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE SET NULL NOT VALID;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SuperAdminPurchaseTransaction_packageId_fkey') THEN
    ALTER TABLE "SuperAdminPurchaseTransaction"
      ADD CONSTRAINT "SuperAdminPurchaseTransaction_packageId_fkey"
      FOREIGN KEY ("packageId") REFERENCES "SuperAdminPackage"("id") ON DELETE SET NULL NOT VALID;
  END IF;
END $$;
