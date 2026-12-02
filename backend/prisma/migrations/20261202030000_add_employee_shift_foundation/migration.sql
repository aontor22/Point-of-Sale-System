-- Additive HRM foundation. Existing employees remain unassigned.
-- The composite foreign key prevents cross-company shift assignments.
BEGIN;

SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';

ALTER TABLE "Shift" ADD COLUMN "lateGraceMinutes" INTEGER NOT NULL DEFAULT 30;
ALTER TABLE "Employee" ADD COLUMN "shiftId" TEXT;

CREATE UNIQUE INDEX "Shift_companyId_id_key" ON "Shift"("companyId", "id");
CREATE INDEX "Employee_companyId_shiftId_idx" ON "Employee"("companyId", "shiftId");

ALTER TABLE "Employee" ADD CONSTRAINT "Employee_companyId_shiftId_fkey"
  FOREIGN KEY ("companyId", "shiftId") REFERENCES "Shift"("companyId", "id")
  ON DELETE RESTRICT ON UPDATE RESTRICT;

COMMIT;
