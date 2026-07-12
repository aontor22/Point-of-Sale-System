-- Add first-class Prisma-managed settings storage.
-- IF NOT EXISTS keeps this migration safe for deployments where the previous
-- currency/settings controllers already created the table with raw SQL.
CREATE TABLE IF NOT EXISTS "AppSetting" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "section" TEXT NOT NULL,
  "page" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "label" TEXT,
  "type" TEXT NOT NULL DEFAULT 'text',
  "value" TEXT,
  "meta" JSONB NOT NULL DEFAULT '{}'::jsonb,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AppSetting_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "AppSetting_companyId_section_page_key_key"
ON "AppSetting" ("companyId", "section", "page", "key");

CREATE INDEX IF NOT EXISTS "AppSetting_company_section_page_idx"
ON "AppSetting" ("companyId", "section", "page");
