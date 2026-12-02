-- Reconcile the existing nullable Warehouse.image field with migration history.
-- Existing image values and all other columns are preserved.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '60s';
ALTER TABLE "public"."Warehouse" ADD COLUMN IF NOT EXISTS "image" TEXT;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'Warehouse'
      AND column_name = 'image' AND data_type = 'text' AND is_nullable = 'YES'
  ) THEN
    RAISE EXCEPTION 'Warehouse.image must be nullable TEXT; review schema drift';
  END IF;
END $$;
COMMIT;
