-- Additive time-only review records; no changes to existing salary or attendance rows.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';
CREATE UNIQUE INDEX "Attendance_companyId_employeeId_id_key" ON "Attendance"("companyId", "employeeId", "id");
CREATE TABLE "AttendanceOvertimeDecision" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "attendanceId" TEXT NOT NULL,
  "candidateMinutes" INTEGER NOT NULL,
  "approvedMinutes" INTEGER NOT NULL,
  "decision" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "decidedById" TEXT NOT NULL,
  "decidedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "AttendanceOvertimeDecision_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "AttendanceOvertimeDecision_minutes_check" CHECK (
    "candidateMinutes" BETWEEN 1 AND 720 AND
    (("decision" = 'APPROVED' AND "approvedMinutes" BETWEEN 1 AND "candidateMinutes") OR
     ("decision" = 'REJECTED' AND "approvedMinutes" = 0)) AND
    char_length(btrim("reason")) BETWEEN 1 AND 500 AND
    char_length("decidedById") BETWEEN 1 AND 128
  ),
  CONSTRAINT "AttendanceOvertimeDecision_attendance_scope_fkey" FOREIGN KEY ("companyId", "employeeId", "attendanceId") REFERENCES "Attendance"("companyId", "employeeId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE UNIQUE INDEX "AttendanceOvertimeDecision_attendanceId_key" ON "AttendanceOvertimeDecision"("attendanceId");
CREATE UNIQUE INDEX "AttendanceOvertimeDecision_scope_key" ON "AttendanceOvertimeDecision"("companyId", "employeeId", "attendanceId");
CREATE INDEX "AttendanceOvertimeDecision_companyId_employeeId_decidedAt_idx" ON "AttendanceOvertimeDecision"("companyId", "employeeId", "decidedAt");
ALTER TABLE "AttendanceOvertimeDecision" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AttendanceOvertimeDecision" FROM PUBLIC;
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON TABLE "AttendanceOvertimeDecision" FROM %I', r);
    END IF;
  END LOOP;
END $$;
COMMIT;
