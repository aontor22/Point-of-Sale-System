-- Phase 15E: subscription lifecycle, trial/grace access and immutable plan entitlements.
-- Additive migration: existing companies and purchase history are preserved.

ALTER TABLE "SuperAdminPackage"
  ADD COLUMN IF NOT EXISTS "gracePeriodDays" INTEGER NOT NULL DEFAULT 7;

ALTER TABLE "SuperAdminPurchaseTransaction"
  ADD COLUMN IF NOT EXISTS "subscriptionStatus" TEXT NOT NULL DEFAULT 'Pending',
  ADD COLUMN IF NOT EXISTS "activatedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "cancelAtPeriodEnd" BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS "cancelledAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "graceEndsAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "maxUsersSnapshot" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "maxStoresSnapshot" INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS "featuresSnapshot" TEXT,
  ADD COLUMN IF NOT EXISTS "renewedFromId" TEXT;

ALTER TABLE "Company"
  ADD COLUMN IF NOT EXISTS "currentSubscriptionId" TEXT,
  ADD COLUMN IF NOT EXISTS "subscriptionTrialEndsAt" TIMESTAMP(3);

UPDATE "SuperAdminPackage"
SET "gracePeriodDays" = LEAST(90, GREATEST(COALESCE("gracePeriodDays", 7), 0));

UPDATE "SuperAdminPurchaseTransaction" transaction_row
SET
  "maxUsersSnapshot" = GREATEST(COALESCE(package_row."maxUsers", transaction_row."maxUsersSnapshot", 1), 1),
  "maxStoresSnapshot" = GREATEST(COALESCE(package_row."maxStores", transaction_row."maxStoresSnapshot", 1), 1),
  "featuresSnapshot" = COALESCE(transaction_row."featuresSnapshot", package_row."features"),
  "activatedAt" = CASE
    WHEN LOWER(transaction_row."status") IN ('paid', 'active')
      THEN COALESCE(transaction_row."activatedAt", transaction_row."purchaseDate", transaction_row."createdAt")
    ELSE transaction_row."activatedAt"
  END,
  "graceEndsAt" = CASE
    WHEN LOWER(COALESCE(transaction_row."billingCycle", package_row."billingCycle", 'Monthly')) = 'lifetime'
      THEN NULL
    WHEN transaction_row."expiryDate" IS NOT NULL
      THEN COALESCE(
        transaction_row."graceEndsAt",
        transaction_row."expiryDate" + (GREATEST(COALESCE(package_row."gracePeriodDays", 7), 0) * INTERVAL '1 day')
      )
    ELSE transaction_row."graceEndsAt"
  END,
  "subscriptionStatus" = CASE
    WHEN LOWER(transaction_row."status") IN ('failed', 'refunded') THEN INITCAP(LOWER(transaction_row."status"))
    WHEN LOWER(transaction_row."status") = 'pending' THEN 'Pending'
    WHEN LOWER(transaction_row."status") IN ('paid', 'active')
      AND (
        LOWER(COALESCE(transaction_row."billingCycle", package_row."billingCycle", 'Monthly')) = 'lifetime'
        OR transaction_row."expiryDate" IS NULL
        OR transaction_row."expiryDate" >= CURRENT_TIMESTAMP
      ) THEN 'Active'
    WHEN LOWER(transaction_row."status") IN ('paid', 'active')
      AND transaction_row."expiryDate" < CURRENT_TIMESTAMP
      AND transaction_row."expiryDate" + (GREATEST(COALESCE(package_row."gracePeriodDays", 7), 0) * INTERVAL '1 day') >= CURRENT_TIMESTAMP
      THEN 'Grace'
    WHEN LOWER(transaction_row."status") IN ('paid', 'active') THEN 'Expired'
    ELSE COALESCE(NULLIF(TRIM(transaction_row."subscriptionStatus"), ''), 'Pending')
  END
FROM "SuperAdminPackage" package_row
WHERE transaction_row."packageId" = package_row."id";

-- Handle legacy rows whose package relation is missing without deleting history.
UPDATE "SuperAdminPurchaseTransaction"
SET
  "activatedAt" = CASE
    WHEN LOWER("status") IN ('paid', 'active') THEN COALESCE("activatedAt", "purchaseDate", "createdAt")
    ELSE "activatedAt"
  END,
  "subscriptionStatus" = CASE
    WHEN LOWER("status") IN ('failed', 'refunded') THEN INITCAP(LOWER("status"))
    WHEN LOWER("status") = 'pending' THEN 'Pending'
    WHEN LOWER("status") IN ('paid', 'active') AND ("expiryDate" IS NULL OR "expiryDate" >= CURRENT_TIMESTAMP) THEN 'Active'
    WHEN LOWER("status") IN ('paid', 'active') AND "expiryDate" + INTERVAL '7 days' >= CURRENT_TIMESTAMP THEN 'Grace'
    WHEN LOWER("status") IN ('paid', 'active') THEN 'Expired'
    ELSE COALESCE(NULLIF(TRIM("subscriptionStatus"), ''), 'Pending')
  END,
  "graceEndsAt" = CASE
    WHEN LOWER(COALESCE("billingCycle", 'Monthly')) = 'lifetime' THEN NULL
    WHEN "expiryDate" IS NOT NULL THEN COALESCE("graceEndsAt", "expiryDate" + INTERVAL '7 days')
    ELSE "graceEndsAt"
  END
WHERE "packageId" IS NULL;

-- Pick one deterministic current entitlement per company.
WITH ranked_subscriptions AS (
  SELECT
    transaction_row."id",
    transaction_row."companyId",
    ROW_NUMBER() OVER (
      PARTITION BY transaction_row."companyId"
      ORDER BY
        CASE WHEN transaction_row."subscriptionStatus" IN ('Active', 'Grace') THEN 0 ELSE 1 END,
        transaction_row."expiryDate" DESC NULLS FIRST,
        transaction_row."purchaseDate" DESC,
        transaction_row."createdAt" DESC,
        transaction_row."id" ASC
    ) AS row_number
  FROM "SuperAdminPurchaseTransaction" transaction_row
  WHERE transaction_row."companyId" IS NOT NULL
    AND transaction_row."subscriptionStatus" IN ('Active', 'Grace')
)
UPDATE "Company" company_row
SET "currentSubscriptionId" = ranked_subscriptions."id"
FROM ranked_subscriptions
WHERE ranked_subscriptions."companyId" = company_row."id"
  AND ranked_subscriptions.row_number = 1
  AND company_row."currentSubscriptionId" IS NULL;

-- Any other overlapping legacy entitlement remains as immutable history, not another active plan.
UPDATE "SuperAdminPurchaseTransaction" transaction_row
SET "subscriptionStatus" = 'Superseded'
FROM "Company" company_row
WHERE transaction_row."companyId" = company_row."id"
  AND transaction_row."subscriptionStatus" IN ('Active', 'Grace')
  AND company_row."currentSubscriptionId" IS NOT NULL
  AND transaction_row."id" <> company_row."currentSubscriptionId";

-- Existing companies without an active entitlement receive a non-destructive transition trial.
UPDATE "Company"
SET "subscriptionTrialEndsAt" = CURRENT_TIMESTAMP + INTERVAL '14 days'
WHERE "currentSubscriptionId" IS NULL
  AND "subscriptionTrialEndsAt" IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS "Company_currentSubscriptionId_key"
  ON "Company"("currentSubscriptionId");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_subscriptionStatus_idx"
  ON "SuperAdminPurchaseTransaction"("subscriptionStatus");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_expiryDate_idx"
  ON "SuperAdminPurchaseTransaction"("expiryDate");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_renewedFromId_idx"
  ON "SuperAdminPurchaseTransaction"("renewedFromId");
CREATE UNIQUE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_openRenewal_key"
  ON "SuperAdminPurchaseTransaction"("renewedFromId")
  WHERE "renewedFromId" IS NOT NULL
    AND LOWER("subscriptionStatus") IN ('renewal due', 'pending', 'active');

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SuperAdminPackage_gracePeriodDays_check') THEN
    ALTER TABLE "SuperAdminPackage"
      ADD CONSTRAINT "SuperAdminPackage_gracePeriodDays_check"
      CHECK ("gracePeriodDays" BETWEEN 0 AND 90);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SuperAdminPurchaseTransaction_maxUsersSnapshot_check') THEN
    ALTER TABLE "SuperAdminPurchaseTransaction"
      ADD CONSTRAINT "SuperAdminPurchaseTransaction_maxUsersSnapshot_check"
      CHECK ("maxUsersSnapshot" >= 1);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'SuperAdminPurchaseTransaction_maxStoresSnapshot_check') THEN
    ALTER TABLE "SuperAdminPurchaseTransaction"
      ADD CONSTRAINT "SuperAdminPurchaseTransaction_maxStoresSnapshot_check"
      CHECK ("maxStoresSnapshot" >= 1);
  END IF;
END $$;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'Company_currentSubscriptionId_fkey'
  ) THEN
    ALTER TABLE "Company"
      ADD CONSTRAINT "Company_currentSubscriptionId_fkey"
      FOREIGN KEY ("currentSubscriptionId")
      REFERENCES "SuperAdminPurchaseTransaction"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'SuperAdminPurchaseTransaction_renewedFromId_fkey'
  ) THEN
    ALTER TABLE "SuperAdminPurchaseTransaction"
      ADD CONSTRAINT "SuperAdminPurchaseTransaction_renewedFromId_fkey"
      FOREIGN KEY ("renewedFromId")
      REFERENCES "SuperAdminPurchaseTransaction"("id")
      ON DELETE SET NULL
      ON UPDATE CASCADE;
  END IF;
END $$;
