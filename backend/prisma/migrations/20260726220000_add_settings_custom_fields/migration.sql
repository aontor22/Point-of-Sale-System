-- Additive JSONB storage for settings-defined fields. Existing rows remain null.
ALTER TABLE "Product"
ADD COLUMN IF NOT EXISTS "customFields" JSONB;

ALTER TABLE "Customer"
ADD COLUMN IF NOT EXISTS "customFields" JSONB;

ALTER TABLE "Sale"
ADD COLUMN IF NOT EXISTS "customFields" JSONB;
