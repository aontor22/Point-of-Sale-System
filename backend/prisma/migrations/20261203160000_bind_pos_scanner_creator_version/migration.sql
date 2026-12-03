-- Existing ephemeral sessions must be re-paired; do not infer an old authentication version.
ALTER TABLE "PosScanSession" ADD COLUMN "creatorAuthVersion" INTEGER;
