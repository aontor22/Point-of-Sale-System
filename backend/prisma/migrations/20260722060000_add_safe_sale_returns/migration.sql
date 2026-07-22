ALTER TABLE "Sale"
  ADD COLUMN IF NOT EXISTS "returnReason" TEXT,
  ADD COLUMN IF NOT EXISTS "returnedAt" TIMESTAMP(3),
  ADD COLUMN IF NOT EXISTS "returnedById" TEXT;

CREATE INDEX IF NOT EXISTS "Sale_companyId_returnedAt_idx"
  ON "Sale"("companyId", "returnedAt");

CREATE INDEX IF NOT EXISTS "Sale_returnedById_idx"
  ON "Sale"("returnedById");

ALTER TABLE "Sale"
  ADD CONSTRAINT "Sale_returnedById_fkey"
  FOREIGN KEY ("returnedById") REFERENCES "User"("id")
  ON DELETE SET NULL NOT VALID;
