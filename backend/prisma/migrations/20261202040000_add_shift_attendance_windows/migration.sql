-- Add per-shift attendance policy settings without rewriting historic attendance.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';

ALTER TABLE "Shift"
  ADD COLUMN "earlyCheckInMinutes" INTEGER NOT NULL DEFAULT 30,
  ADD COLUMN "maxLateCheckInMinutes" INTEGER NOT NULL DEFAULT 120,
  ADD COLUMN "earlyExitGraceMinutes" INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN "maxLateCheckOutMinutes" INTEGER NOT NULL DEFAULT 120;

ALTER TABLE "Shift" ADD CONSTRAINT "Shift_attendance_windows_check" CHECK (
  "lateGraceMinutes" BETWEEN 0 AND 120
  AND "earlyCheckInMinutes" BETWEEN 0 AND 120
  AND "maxLateCheckInMinutes" BETWEEN 0 AND 720
  AND "earlyExitGraceMinutes" BETWEEN 0 AND 120
  AND "maxLateCheckOutMinutes" BETWEEN 0 AND 720
  AND "maxLateCheckInMinutes" >= "lateGraceMinutes"
);
COMMIT;
