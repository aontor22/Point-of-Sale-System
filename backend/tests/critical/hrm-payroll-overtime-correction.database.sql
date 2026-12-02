-- Run only against the temporary database created by Step 10E.1A QA.
-- Every inserted row is rolled back at the end.
BEGIN;

INSERT INTO "Company" ("id", "name", "updatedAt")
VALUES ('qa-correction-company', 'Overtime Correction QA', TIMESTAMP '2026-12-03 09:00:00.000');

INSERT INTO "Employee" ("id", "companyId", "employeeNo", "fullName", "startDate", "updatedAt")
VALUES ('qa-correction-employee', 'qa-correction-company', 'QA-001', 'QA Employee',
        TIMESTAMP '2026-01-01 00:00:00.000', TIMESTAMP '2026-12-03 09:00:00.000');

INSERT INTO "User" ("id", "companyId", "userNo", "fullName", "email", "password", "updatedAt")
VALUES
  ('qa-correction-requester', 'qa-correction-company', 'QA-U-001', 'QA Requester',
   'qa-correction-requester@example.invalid', 'not-a-real-password', TIMESTAMP '2026-12-03 09:00:00.000'),
  ('qa-correction-reviewer', 'qa-correction-company', 'QA-U-002', 'QA Reviewer',
   'qa-correction-reviewer@example.invalid', 'not-a-real-password', TIMESTAMP '2026-12-03 09:00:00.000');

INSERT INTO "Payroll" (
  "id", "companyId", "employeeId", "payrollMonth", "basicSalary", "allowances",
  "deductions", "netSalary", "overtimeApplication"
) VALUES (
  'qa-correction-source', 'qa-correction-company', 'qa-correction-employee', '2026-11',
  20000.00, 1375.00, 123.00, 21252.00, '{"version":1}'::jsonb
);

INSERT INTO "Payroll" (
  "id", "companyId", "employeeId", "payrollMonth", "basicSalary", "allowances",
  "deductions", "netSalary"
) VALUES (
  'qa-correction-target', 'qa-correction-company', 'qa-correction-employee', '2026-12',
  15000.00, 500.00, 100.00, 15400.00
);

INSERT INTO "PayrollOvertimeCorrection" (
  "id", "companyId", "employeeId", "sourcePayrollId", "sourcePayrollMonth", "sourceRevision",
  "candidateMinutes", "originalApprovedMinutes", "correctedApprovedMinutes",
  "originalHourlyRate", "correctedHourlyRate", "originalOvertimeAmount",
  "correctedOvertimeAmount", "adjustmentAmount", "sourceQuoteToken", "reason",
  "requestedById", "requestedAt"
) VALUES (
  'qa-correction-1', 'qa-correction-company', 'qa-correction-employee',
  'qa-correction-source', '2026-11', 1, 240, 150, 120,
  150.00, 150.00, 375.00, 300.00, -75.00, repeat('a', 64),
  'Verified overtime correction', 'qa-correction-requester',
  TIMESTAMP '2026-12-03 09:30:00.000'
);

INSERT INTO "PayrollOvertimeCorrectionEvent" (
  "id", "companyId", "correctionId", "event", "actorId", "reason", "metadata"
) VALUES (
  'qa-correction-event-1', 'qa-correction-company', 'qa-correction-1',
  'REQUESTED', 'qa-correction-requester', 'Verified overtime correction',
  '{"adjustmentAmount":"-75.00"}'::jsonb
);

UPDATE "PayrollOvertimeCorrection"
SET "status"='APPROVED',
    "reviewedById"='qa-correction-reviewer',
    "reviewedAt"=TIMESTAMP '2026-12-03 09:40:00.000',
    "reviewReason"='Independently verified'
WHERE "id"='qa-correction-1' AND "companyId"='qa-correction-company';

INSERT INTO "PayrollOvertimeCorrectionEvent" (
  "id", "companyId", "correctionId", "event", "actorId", "reason", "metadata"
) VALUES (
  'qa-correction-event-2', 'qa-correction-company', 'qa-correction-1',
  'APPROVED', 'qa-correction-reviewer', 'Independently verified',
  '{"decision":"APPROVE"}'::jsonb
);

UPDATE "PayrollOvertimeCorrection"
SET "status"='APPLIED',
    "targetPayrollId"='qa-correction-target',
    "appliedById"='qa-correction-reviewer',
    "appliedAt"=TIMESTAMP '2026-12-03 10:00:00.000',
    "targetPayrollBefore"='{"allowances":"500.00","deductions":"100.00","netSalary":"15400.00","overtimeCorrectionTotal":"0.00","overtimeCorrectionCount":0}'::jsonb,
    "targetPayrollAfter"='{"allowances":"425.00","deductions":"100.00","netSalary":"15325.00","overtimeCorrectionTotal":"-75.00","overtimeCorrectionCount":1}'::jsonb
WHERE "id"='qa-correction-1' AND "companyId"='qa-correction-company';

UPDATE "Payroll"
SET "allowances"=425.00,
    "deductions"=100.00,
    "netSalary"=15325.00,
    "overtimeCorrectionTotal"=-75.00,
    "overtimeCorrectionCount"=1,
    "updatedAt"=TIMESTAMP '2026-12-03 10:00:00.000'
WHERE "id"='qa-correction-target' AND "companyId"='qa-correction-company';

INSERT INTO "PayrollOvertimeCorrectionEvent" (
  "id", "companyId", "correctionId", "event", "actorId", "reason", "metadata"
) VALUES (
  'qa-correction-event-3', 'qa-correction-company', 'qa-correction-1',
  'APPLIED', 'qa-correction-reviewer', 'Applied to the next unposted payroll',
  '{"targetPayrollId":"qa-correction-target","adjustmentAmount":"-75.00"}'::jsonb
);

DO $$
DECLARE target RECORD; source RECORD;
BEGIN
  SELECT "allowances", "deductions", "netSalary", "overtimeCorrectionTotal", "overtimeCorrectionCount"
    INTO target FROM "Payroll" WHERE "id"='qa-correction-target';
  IF target."allowances" <> 425.00 OR target."deductions" <> 100.00 OR
     target."netSalary" <> 15325.00 OR target."overtimeCorrectionTotal" <> -75.00 OR
     target."overtimeCorrectionCount" <> 1 THEN
    RAISE EXCEPTION 'Target payroll correction values do not match';
  END IF;
  SELECT "allowances", "netSalary" INTO source FROM "Payroll" WHERE "id"='qa-correction-source';
  IF source."allowances" <> 1375.00 OR source."netSalary" <> 21252.00 THEN
    RAISE EXCEPTION 'Original payroll was unexpectedly modified';
  END IF;
  RAISE NOTICE 'PASS: negative adjustment and immutable source payroll';
END $$;

DO $$
BEGIN
  BEGIN
    UPDATE "Payroll" SET "netSalary"=15326.00 WHERE "id"='qa-correction-target';
    RAISE EXCEPTION 'Expected corrected target payroll to reject a financial edit';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: corrected target payroll financial edit blocked';
  END;
END $$;

DO $$
BEGIN
  BEGIN
    DELETE FROM "Payroll" WHERE "id"='qa-correction-target';
    RAISE EXCEPTION 'Expected corrected target payroll deletion to be blocked';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: corrected target payroll deletion blocked';
  END;
END $$;

-- A corrected payroll may subsequently receive its own overtime application,
-- but only when the stored quote base matches the corrected row exactly.
UPDATE "Payroll"
SET "allowances"=575.00,
    "netSalary"=15475.00,
    "overtimeApplication"='{
      "version":1,
      "quoteToken":"cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc",
      "confirmBaseExcludesOvertime":true,
      "appliedById":"qa-correction-reviewer",
      "quote":{
        "base":{"basicSalary":"15000.00","allowances":"425.00","deductions":"100.00","netSalary":"15325.00"},
        "result":{"basicSalary":"15000.00","allowances":"575.00","deductions":"100.00","netSalary":"15475.00"}
      }
    }'::jsonb,
    "updatedAt"=TIMESTAMP '2026-12-03 10:05:00.000'
WHERE "id"='qa-correction-target' AND "companyId"='qa-correction-company';

DO $$
DECLARE target RECORD;
BEGIN
  SELECT "allowances", "netSalary", "overtimeCorrectionTotal", "overtimeCorrectionCount", "overtimeApplication"
    INTO target FROM "Payroll" WHERE "id"='qa-correction-target';
  IF target."allowances" <> 575.00 OR target."netSalary" <> 15475.00 OR
     target."overtimeCorrectionTotal" <> -75.00 OR target."overtimeCorrectionCount" <> 1 OR
     target."overtimeApplication" IS NULL THEN
    RAISE EXCEPTION 'Overtime application after correction was not preserved';
  END IF;
  RAISE NOTICE 'PASS: corrected payroll can receive a later valid overtime application';
END $$;

DO $$
BEGIN
  BEGIN
    UPDATE "Payroll" SET "netSalary"=15476.00 WHERE "id"='qa-correction-target';
    RAISE EXCEPTION 'Expected applied overtime and correction payroll to reject a financial edit';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: later applied overtime keeps corrected payroll immutable';
  END;
END $$;

DO $$
BEGIN
  BEGIN
    UPDATE "Payroll" SET "netSalary"=21253.00 WHERE "id"='qa-correction-source';
    RAISE EXCEPTION 'Expected original applied payroll to reject a financial edit';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: original applied payroll remains immutable';
  END;
END $$;

DO $$
BEGIN
  BEGIN
    UPDATE "PayrollOvertimeCorrection"
      SET "reason"='Changed after request' WHERE "id"='qa-correction-1';
    RAISE EXCEPTION 'Expected correction request details to be immutable';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: correction request details are immutable';
  END;
END $$;

DO $$
BEGIN
  BEGIN
    UPDATE "PayrollOvertimeCorrectionEvent"
      SET "reason"='Changed event' WHERE "id"='qa-correction-event-1';
    RAISE EXCEPTION 'Expected correction events to be append-only';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: correction events are append-only';
  END;
END $$;

DO $$
BEGIN
  BEGIN
    DELETE FROM "PayrollOvertimeCorrectionEvent" WHERE "id"='qa-correction-event-1';
    RAISE EXCEPTION 'Expected correction event deletion to be blocked';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: correction event deletion blocked';
  END;
END $$;

-- A requester cannot approve their own correction, even with direct SQL.
INSERT INTO "PayrollOvertimeCorrection" (
  "id", "companyId", "employeeId", "sourcePayrollId", "sourcePayrollMonth", "sourceRevision",
  "candidateMinutes", "originalApprovedMinutes", "correctedApprovedMinutes",
  "originalHourlyRate", "correctedHourlyRate", "originalOvertimeAmount",
  "correctedOvertimeAmount", "adjustmentAmount", "sourceQuoteToken", "reason",
  "requestedById", "requestedAt"
) VALUES (
  'qa-correction-self', 'qa-correction-company', 'qa-correction-employee',
  'qa-correction-source', '2026-11', 2, 240, 120, 90,
  150.00, 150.00, 300.00, 225.00, -75.00, repeat('b', 64),
  'Second correction request', 'qa-correction-requester',
  TIMESTAMP '2026-12-03 10:10:00.000'
);

DO $$
BEGIN
  BEGIN
    UPDATE "PayrollOvertimeCorrection"
    SET "status"='APPROVED',
        "reviewedById"='qa-correction-requester',
        "reviewedAt"=TIMESTAMP '2026-12-03 10:11:00.000',
        "reviewReason"='Self approval attempt'
    WHERE "id"='qa-correction-self';
    RAISE EXCEPTION 'Expected self-approval to be blocked';
  EXCEPTION WHEN check_violation THEN
    RAISE NOTICE 'PASS: self-approval blocked by database trigger';
  END;
END $$;

DO $$
BEGIN
  IF NOT (SELECT relrowsecurity FROM pg_class WHERE relname='PayrollOvertimeCorrection') OR
     NOT (SELECT relrowsecurity FROM pg_class WHERE relname='PayrollOvertimeCorrectionEvent') THEN
    RAISE EXCEPTION 'Correction audit tables must have row-level security enabled';
  END IF;
  RAISE NOTICE 'PASS: correction audit tables have RLS enabled';
END $$;

ROLLBACK;
