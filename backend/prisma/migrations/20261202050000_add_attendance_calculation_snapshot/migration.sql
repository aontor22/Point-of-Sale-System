-- Additive: legacy attendance rows retain their original values and null metadata.
ALTER TABLE "Attendance"
  ADD COLUMN "shiftSnapshot" JSONB,
  ADD COLUMN "calculationState" TEXT,
  ADD COLUMN "lateMinutes" INTEGER,
  ADD COLUMN "earlyExitMinutes" INTEGER,
  ADD COLUMN "overtimeCandidateMinutes" INTEGER;

ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_calculation_metadata_check" CHECK (
  ("shiftSnapshot" IS NULL AND "calculationState" IS NULL AND "lateMinutes" IS NULL
    AND "earlyExitMinutes" IS NULL AND "overtimeCandidateMinutes" IS NULL)
  OR (
    "shiftSnapshot" IS NOT NULL AND jsonb_typeof("shiftSnapshot") = 'object'
    AND "calculationState" IS NOT NULL AND "calculationState" IN ('CHECKED_IN', 'MISSING_CHECK_OUT', 'COMPLETED')
    AND "checkIn" IS NOT NULL AND "lateMinutes" IS NOT NULL AND "lateMinutes" >= 0
    AND "status" IN ('PRESENT', 'LATE')
    AND (("calculationState" = 'COMPLETED' AND "checkOut" IS NOT NULL AND "checkOut" > "checkIn"
      AND "workMinutes" IS NOT NULL AND "workMinutes" >= 0 AND "earlyExitMinutes" IS NOT NULL AND "earlyExitMinutes" >= 0
      AND "overtimeCandidateMinutes" IS NOT NULL AND "overtimeCandidateMinutes" >= 0)
      OR ("calculationState" IN ('CHECKED_IN', 'MISSING_CHECK_OUT') AND "checkOut" IS NULL
        AND "workMinutes" IS NULL AND "earlyExitMinutes" IS NULL AND "overtimeCandidateMinutes" IS NULL))
  )
);
