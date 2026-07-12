-- Add an idempotency key for offline POS order sync.
ALTER TABLE "Sale" ADD COLUMN IF NOT EXISTS "clientOrderId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "Sale_companyId_clientOrderId_key"
ON "Sale" ("companyId", "clientOrderId");
