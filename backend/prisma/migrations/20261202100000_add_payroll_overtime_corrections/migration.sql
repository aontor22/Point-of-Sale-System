-- Append-only, tenant-scoped overtime correction requests and next-payroll adjustments.
-- Original attendance decisions, applied overtime snapshots and posted journals remain unchanged.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';

ALTER TABLE "Payroll"
  ADD COLUMN "overtimeCorrectionTotal" DECIMAL(12,2) NOT NULL DEFAULT 0,
  ADD COLUMN "overtimeCorrectionCount" INTEGER NOT NULL DEFAULT 0,
  ADD CONSTRAINT "Payroll_overtimeCorrectionCount_check"
    CHECK ("overtimeCorrectionCount" >= 0);

CREATE UNIQUE INDEX "Payroll_companyId_employeeId_id_key"
  ON "Payroll"("companyId", "employeeId", "id");

CREATE TABLE "PayrollOvertimeCorrection" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "sourcePayrollId" TEXT NOT NULL,
  "targetPayrollId" TEXT,
  "sourcePayrollMonth" TEXT NOT NULL,
  "sourceRevision" INTEGER NOT NULL,
  "candidateMinutes" INTEGER NOT NULL,
  "originalApprovedMinutes" INTEGER NOT NULL,
  "correctedApprovedMinutes" INTEGER NOT NULL,
  "originalHourlyRate" DECIMAL(12,2) NOT NULL,
  "correctedHourlyRate" DECIMAL(12,2) NOT NULL,
  "originalOvertimeAmount" DECIMAL(12,2) NOT NULL,
  "correctedOvertimeAmount" DECIMAL(12,2) NOT NULL,
  "adjustmentAmount" DECIMAL(12,2) NOT NULL,
  "sourceQuoteToken" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'REQUESTED',
  "requestedById" TEXT NOT NULL,
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "reviewReason" TEXT,
  "appliedById" TEXT,
  "appliedAt" TIMESTAMP(3),
  "targetPayrollBefore" JSONB,
  "targetPayrollAfter" JSONB,
  CONSTRAINT "PayrollOvertimeCorrection_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PayrollOvertimeCorrection_scope_key" UNIQUE ("companyId", "id"),
  CONSTRAINT "PayrollOvertimeCorrection_values_check" CHECK (
    "sourcePayrollMonth" ~ '^[1-9][0-9]{3}-(0[1-9]|1[0-2])$'
    AND "candidateMinutes" BETWEEN 1 AND 92160
    AND "originalApprovedMinutes" BETWEEN 0 AND "candidateMinutes"
    AND "correctedApprovedMinutes" BETWEEN 0 AND "candidateMinutes"
    AND "originalHourlyRate" BETWEEN 0.01 AND 9999999.99
    AND "correctedHourlyRate" BETWEEN 0.01 AND 9999999.99
    AND "originalOvertimeAmount" >= 0 AND "correctedOvertimeAmount" >= 0
    AND "adjustmentAmount" = "correctedOvertimeAmount" - "originalOvertimeAmount"
    AND "sourceQuoteToken" ~ '^[0-9a-f]{64}$'
    AND char_length(btrim("reason")) BETWEEN 1 AND 500
    AND "reason" !~ '[[:cntrl:]]'
    AND ("targetPayrollId" IS NULL OR "targetPayrollId" <> "sourcePayrollId")
    AND "status" IN ('REQUESTED', 'APPROVED', 'REJECTED', 'APPLIED')
  ),
  CONSTRAINT "PayrollOvertimeCorrection_state_check" CHECK (
    (
      "status" = 'REQUESTED' AND
      "reviewedById" IS NULL AND "reviewedAt" IS NULL AND "reviewReason" IS NULL AND
      "appliedById" IS NULL AND "appliedAt" IS NULL AND "targetPayrollId" IS NULL AND
      "targetPayrollBefore" IS NULL AND "targetPayrollAfter" IS NULL
    ) OR (
      "status" IN ('APPROVED', 'REJECTED') AND
      "reviewedById" IS NOT NULL AND "reviewedAt" IS NOT NULL AND
      "reviewReason" IS NOT NULL AND char_length(btrim("reviewReason")) BETWEEN 1 AND 500 AND
      "reviewReason" !~ '[[:cntrl:]]' AND
      "appliedById" IS NULL AND "appliedAt" IS NULL AND "targetPayrollId" IS NULL AND
      "targetPayrollBefore" IS NULL AND "targetPayrollAfter" IS NULL
    ) OR (
      "status" = 'APPLIED' AND
      "reviewedById" IS NOT NULL AND "reviewedAt" IS NOT NULL AND
      "reviewReason" IS NOT NULL AND char_length(btrim("reviewReason")) BETWEEN 1 AND 500 AND
      "reviewReason" !~ '[[:cntrl:]]' AND
      "appliedById" IS NOT NULL AND "appliedAt" IS NOT NULL AND
      (
        ("adjustmentAmount" = 0 AND "targetPayrollId" IS NULL AND
          "targetPayrollBefore" IS NULL AND "targetPayrollAfter" IS NULL)
        OR
        ("adjustmentAmount" <> 0 AND "targetPayrollId" IS NOT NULL AND
          jsonb_typeof("targetPayrollBefore") = 'object' AND
          jsonb_typeof("targetPayrollAfter") = 'object')
      )
    )
  ),
  CONSTRAINT "PayrollOvertimeCorrection_company_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrection_employee_scope_fkey"
    FOREIGN KEY ("companyId", "employeeId") REFERENCES "Employee"("companyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrection_sourcePayroll_scope_fkey"
    FOREIGN KEY ("companyId", "employeeId", "sourcePayrollId")
    REFERENCES "Payroll"("companyId", "employeeId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrection_targetPayroll_scope_fkey"
    FOREIGN KEY ("companyId", "employeeId", "targetPayrollId")
    REFERENCES "Payroll"("companyId", "employeeId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrection_requestedBy_fkey"
    FOREIGN KEY ("requestedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrection_reviewedBy_fkey"
    FOREIGN KEY ("reviewedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrection_appliedBy_fkey"
    FOREIGN KEY ("appliedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);

CREATE INDEX "PayrollOvertimeCorrection_source_idx"
  ON "PayrollOvertimeCorrection"("companyId", "sourcePayrollId", "requestedAt");
CREATE UNIQUE INDEX "PayrollOvertimeCorrection_source_revision_key"
  ON "PayrollOvertimeCorrection"("companyId", "sourcePayrollId", "sourceRevision");
CREATE INDEX "PayrollOvertimeCorrection_target_idx"
  ON "PayrollOvertimeCorrection"("companyId", "targetPayrollId", "status");
CREATE INDEX "PayrollOvertimeCorrection_employee_status_idx"
  ON "PayrollOvertimeCorrection"("companyId", "employeeId", "status");
CREATE UNIQUE INDEX "PayrollOvertimeCorrection_one_open_per_source_key"
  ON "PayrollOvertimeCorrection"("companyId", "sourcePayrollId")
  WHERE "status" IN ('REQUESTED', 'APPROVED');

CREATE TABLE "PayrollOvertimeCorrectionEvent" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "correctionId" TEXT NOT NULL,
  "event" TEXT NOT NULL,
  "actorId" TEXT NOT NULL,
  "reason" TEXT NOT NULL,
  "metadata" JSONB NOT NULL DEFAULT '{}',
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PayrollOvertimeCorrectionEvent_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "PayrollOvertimeCorrectionEvent_event_check" CHECK (
    "event" IN ('REQUESTED', 'APPROVED', 'REJECTED', 'APPLIED')
    AND char_length(btrim("reason")) BETWEEN 1 AND 500
    AND "reason" !~ '[[:cntrl:]]'
    AND jsonb_typeof("metadata") = 'object'
  ),
  CONSTRAINT "PayrollOvertimeCorrectionEvent_company_fkey"
    FOREIGN KEY ("companyId") REFERENCES "Company"("id") ON DELETE CASCADE ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrectionEvent_correction_scope_fkey"
    FOREIGN KEY ("companyId", "correctionId")
    REFERENCES "PayrollOvertimeCorrection"("companyId", "id") ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT "PayrollOvertimeCorrectionEvent_actor_fkey"
    FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE RESTRICT
);
CREATE INDEX "PayrollOvertimeCorrectionEvent_history_idx"
  ON "PayrollOvertimeCorrectionEvent"("companyId", "correctionId", "createdAt");

-- A correction request is immutable. Only REQUESTED -> APPROVED/REJECTED and
-- APPROVED -> APPLIED transitions are permitted; every transition has an event.
CREATE FUNCTION protect_payroll_overtime_correction() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor_company TEXT; actor_employee TEXT; actor_status TEXT;
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Payroll overtime correction history cannot be deleted' USING ERRCODE = '23514';
  END IF;

  IF ROW(
    NEW."id", NEW."companyId", NEW."employeeId", NEW."sourcePayrollId",
    NEW."sourcePayrollMonth", NEW."sourceRevision", NEW."candidateMinutes", NEW."originalApprovedMinutes",
    NEW."correctedApprovedMinutes", NEW."originalHourlyRate", NEW."correctedHourlyRate",
    NEW."originalOvertimeAmount", NEW."correctedOvertimeAmount", NEW."adjustmentAmount",
    NEW."sourceQuoteToken", NEW."reason", NEW."requestedById", NEW."requestedAt"
  ) IS DISTINCT FROM ROW(
    OLD."id", OLD."companyId", OLD."employeeId", OLD."sourcePayrollId",
    OLD."sourcePayrollMonth", OLD."sourceRevision", OLD."candidateMinutes", OLD."originalApprovedMinutes",
    OLD."correctedApprovedMinutes", OLD."originalHourlyRate", OLD."correctedHourlyRate",
    OLD."originalOvertimeAmount", OLD."correctedOvertimeAmount", OLD."adjustmentAmount",
    OLD."sourceQuoteToken", OLD."reason", OLD."requestedById", OLD."requestedAt"
  ) THEN
    RAISE EXCEPTION 'Payroll overtime correction request fields are immutable' USING ERRCODE = '23514';
  END IF;

  IF OLD."status" = 'REQUESTED' AND NEW."status" IN ('APPROVED', 'REJECTED') THEN
    IF OLD."reviewedById" IS NOT NULL OR NEW."reviewedById" IS NULL OR NEW."reviewedAt" IS NULL
      OR NEW."reviewReason" IS NULL OR char_length(btrim(NEW."reviewReason")) NOT BETWEEN 1 AND 500
      OR NEW."reviewReason" ~ '[[:cntrl:]]'
      OR NEW."appliedById" IS NOT NULL OR NEW."appliedAt" IS NOT NULL
      OR NEW."targetPayrollId" IS NOT NULL OR NEW."targetPayrollBefore" IS NOT NULL OR NEW."targetPayrollAfter" IS NOT NULL
      OR NEW."reviewedById" = NEW."requestedById" THEN
      RAISE EXCEPTION 'Invalid overtime correction review transition' USING ERRCODE = '23514';
    END IF;
    SELECT "companyId", "employeeId", "status" INTO actor_company, actor_employee, actor_status
      FROM "User" WHERE "id" = NEW."reviewedById";
    IF actor_company IS DISTINCT FROM NEW."companyId" OR actor_employee = NEW."employeeId" OR actor_status <> 'ACTIVE' THEN
      RAISE EXCEPTION 'Overtime correction reviewer must be an active non-self company user' USING ERRCODE = '23514';
    END IF;
    RETURN NEW;
  END IF;

  IF OLD."status" = 'APPROVED' AND NEW."status" = 'APPLIED' THEN
    IF NEW."reviewedById" IS DISTINCT FROM OLD."reviewedById"
      OR NEW."reviewedAt" IS DISTINCT FROM OLD."reviewedAt"
      OR NEW."reviewReason" IS DISTINCT FROM OLD."reviewReason"
      OR NEW."appliedById" IS DISTINCT FROM OLD."reviewedById"
      OR NEW."appliedAt" IS NULL
      OR (NEW."adjustmentAmount" = 0 AND (NEW."targetPayrollId" IS NOT NULL OR NEW."targetPayrollBefore" IS NOT NULL OR NEW."targetPayrollAfter" IS NOT NULL))
      OR (NEW."adjustmentAmount" <> 0 AND (NEW."targetPayrollId" IS NULL OR NEW."targetPayrollBefore" IS NULL OR NEW."targetPayrollAfter" IS NULL)) THEN
      RAISE EXCEPTION 'Invalid overtime correction application transition' USING ERRCODE = '23514';
    END IF;
    SELECT "companyId", "employeeId", "status" INTO actor_company, actor_employee, actor_status
      FROM "User" WHERE "id" = NEW."appliedById";
    IF actor_company IS DISTINCT FROM NEW."companyId" OR actor_employee = NEW."employeeId" OR actor_status <> 'ACTIVE' THEN
      RAISE EXCEPTION 'Overtime correction applier must be an active non-self company user' USING ERRCODE = '23514';
    END IF;
    IF NEW."adjustmentAmount" <> 0 THEN
      IF NOT EXISTS (
        SELECT 1 FROM "Payroll" target
        WHERE target."id" = NEW."targetPayrollId"
          AND target."companyId" = NEW."companyId"
          AND target."employeeId" = NEW."employeeId"
          AND target."payrollMonth" > NEW."sourcePayrollMonth"
          AND target."accountingStatus" = 'UNPOSTED'
          AND target."paymentStatus" = 'PENDING'
          AND target."accrualJournalId" IS NULL
          AND target."paymentJournalId" IS NULL
          AND target."accruedAt" IS NULL
          AND target."accountingPaidAt" IS NULL
          AND target."paymentDate" IS NULL
          AND target."paymentMethod" IS NULL
          AND target."bankAccountId" IS NULL
          AND target."overtimeApplication" IS NULL
          AND target."allowances"::text = NEW."targetPayrollBefore"->>'allowances'
          AND target."deductions"::text = NEW."targetPayrollBefore"->>'deductions'
          AND target."netSalary"::text = NEW."targetPayrollBefore"->>'netSalary'
          AND target."overtimeCorrectionTotal"::text = NEW."targetPayrollBefore"->>'overtimeCorrectionTotal'
          AND target."overtimeCorrectionCount" = (NEW."targetPayrollBefore"->>'overtimeCorrectionCount')::integer
          AND (NEW."targetPayrollAfter"->>'allowances')::numeric >= 0
          AND (NEW."targetPayrollAfter"->>'deductions')::numeric >= 0
          AND (NEW."targetPayrollAfter"->>'netSalary')::numeric >= 0
          AND target."basicSalary" + (NEW."targetPayrollAfter"->>'allowances')::numeric =
              (NEW."targetPayrollAfter"->>'netSalary')::numeric + (NEW."targetPayrollAfter"->>'deductions')::numeric
          AND (NEW."adjustmentAmount" >= 0 OR target."allowances" >= -NEW."adjustmentAmount")
          AND (NEW."adjustmentAmount" >= 0 OR target."netSalary" >= -NEW."adjustmentAmount")
      ) THEN
        RAISE EXCEPTION 'Overtime correction target must be a later payroll for the same employee' USING ERRCODE = '23514';
      END IF;
      IF (NEW."targetPayrollAfter"->>'overtimeCorrectionTotal')::numeric -
         (NEW."targetPayrollBefore"->>'overtimeCorrectionTotal')::numeric <> NEW."adjustmentAmount"
        OR (NEW."targetPayrollAfter"->>'overtimeCorrectionCount')::integer <>
           (NEW."targetPayrollBefore"->>'overtimeCorrectionCount')::integer + 1
        OR (
          NEW."adjustmentAmount" > 0 AND (
            (NEW."targetPayrollAfter"->>'allowances')::numeric -
            (NEW."targetPayrollBefore"->>'allowances')::numeric <> NEW."adjustmentAmount"
            OR (NEW."targetPayrollAfter"->>'netSalary')::numeric -
               (NEW."targetPayrollBefore"->>'netSalary')::numeric <> NEW."adjustmentAmount"
            OR (NEW."targetPayrollAfter"->>'deductions')::numeric <>
               (NEW."targetPayrollBefore"->>'deductions')::numeric
          )
        )
        OR (
          NEW."adjustmentAmount" < 0 AND (
            (NEW."targetPayrollAfter"->>'allowances')::numeric -
            (NEW."targetPayrollBefore"->>'allowances')::numeric <> NEW."adjustmentAmount"
            OR (NEW."targetPayrollAfter"->>'netSalary')::numeric -
               (NEW."targetPayrollBefore"->>'netSalary')::numeric <> NEW."adjustmentAmount"
            OR (NEW."targetPayrollAfter"->>'deductions')::numeric <>
               (NEW."targetPayrollBefore"->>'deductions')::numeric
          )
        ) THEN
        RAISE EXCEPTION 'Overtime correction target snapshot does not match the approved adjustment' USING ERRCODE = '23514';
      END IF;
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Invalid payroll overtime correction state transition' USING ERRCODE = '23514';
END;
$$;
CREATE TRIGGER "PayrollOvertimeCorrection_protect"
  BEFORE UPDATE OR DELETE ON "PayrollOvertimeCorrection"
  FOR EACH ROW EXECUTE FUNCTION protect_payroll_overtime_correction();

-- Requests can only be created by an active user in the same company who is not
-- the employee whose payroll is being corrected.
CREATE FUNCTION validate_payroll_overtime_correction_request() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor_company TEXT; actor_employee TEXT; actor_status TEXT; next_revision INTEGER;
BEGIN
  SELECT COALESCE(MAX("sourceRevision"), 0) + 1 INTO next_revision
    FROM "PayrollOvertimeCorrection"
    WHERE "companyId" = NEW."companyId" AND "sourcePayrollId" = NEW."sourcePayrollId";
  IF NEW."sourceRevision" <> next_revision THEN
    RAISE EXCEPTION 'Overtime correction revision must be the next source revision' USING ERRCODE = '23514';
  END IF;
  SELECT "companyId", "employeeId", "status" INTO actor_company, actor_employee, actor_status
    FROM "User" WHERE "id" = NEW."requestedById";
  IF actor_company IS DISTINCT FROM NEW."companyId" OR actor_employee = NEW."employeeId" OR actor_status <> 'ACTIVE'
    OR NEW."status" <> 'REQUESTED' THEN
    RAISE EXCEPTION 'Invalid overtime correction requester' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "PayrollOvertimeCorrection_validate_request"
  BEFORE INSERT ON "PayrollOvertimeCorrection"
  FOR EACH ROW EXECUTE FUNCTION validate_payroll_overtime_correction_request();

-- Event history is append-only and tenant-scoped.
CREATE FUNCTION protect_payroll_overtime_correction_event() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE actor_company TEXT; actor_status TEXT; correction_status TEXT;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'Payroll overtime correction events are append-only' USING ERRCODE = '23514';
  END IF;
  SELECT "companyId", "status" INTO actor_company, actor_status FROM "User" WHERE "id" = NEW."actorId";
  SELECT "status" INTO correction_status FROM "PayrollOvertimeCorrection"
    WHERE "companyId" = NEW."companyId" AND "id" = NEW."correctionId";
  IF actor_company IS DISTINCT FROM NEW."companyId" OR actor_status <> 'ACTIVE'
    OR correction_status IS DISTINCT FROM NEW."event" THEN
    RAISE EXCEPTION 'Invalid payroll overtime correction event' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "PayrollOvertimeCorrectionEvent_append_only"
  BEFORE INSERT OR UPDATE OR DELETE ON "PayrollOvertimeCorrectionEvent"
  FOR EACH ROW EXECUTE FUNCTION protect_payroll_overtime_correction_event();

-- Preserve the existing applied-overtime lock, including the new correction totals.
CREATE OR REPLACE FUNCTION protect_applied_payroll_overtime() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."overtimeApplication" IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Applied overtime payroll cannot be deleted' USING ERRCODE = '23514';
  END IF;
  IF ROW(
    NEW."id", NEW."companyId", NEW."employeeId", NEW."payrollMonth",
    NEW."basicSalary", NEW."allowances", NEW."deductions", NEW."netSalary",
    NEW."overtimeApplication", NEW."overtimeCorrectionTotal", NEW."overtimeCorrectionCount"
  ) IS DISTINCT FROM ROW(
    OLD."id", OLD."companyId", OLD."employeeId", OLD."payrollMonth",
    OLD."basicSalary", OLD."allowances", OLD."deductions", OLD."netSalary",
    OLD."overtimeApplication", OLD."overtimeCorrectionTotal", OLD."overtimeCorrectionCount"
  ) THEN
    RAISE EXCEPTION 'Applied overtime payroll financial history is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;

-- A payroll receiving a correction adjustment is locked against ordinary
-- financial edits/deletion. The one authorized adjustment update must exactly
-- match the immutable before/after snapshot stored in the applied correction.
CREATE FUNCTION protect_applied_payroll_overtime_corrections() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE has_correction BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM "PayrollOvertimeCorrection" c
    WHERE c."companyId" = OLD."companyId" AND c."employeeId" = OLD."employeeId"
      AND c."targetPayrollId" = OLD."id" AND c."status" = 'APPLIED'
  ) INTO has_correction;

  IF TG_OP = 'DELETE' THEN
    IF has_correction OR OLD."overtimeCorrectionCount" > 0 THEN
      RAISE EXCEPTION 'Payroll with applied overtime correction cannot be deleted' USING ERRCODE = '23514';
    END IF;
    RETURN OLD;
  END IF;

  IF has_correction OR OLD."overtimeCorrectionCount" > 0 THEN
    IF ROW(NEW."id", NEW."companyId", NEW."employeeId", NEW."payrollMonth", NEW."basicSalary")
       IS DISTINCT FROM ROW(OLD."id", OLD."companyId", OLD."employeeId", OLD."payrollMonth", OLD."basicSalary") THEN
      RAISE EXCEPTION 'Payroll identity and base salary are immutable after overtime correction' USING ERRCODE = '23514';
    END IF;

    IF OLD."overtimeApplication" IS NULL AND NEW."overtimeApplication" IS NOT NULL THEN
      IF jsonb_typeof(NEW."overtimeApplication") IS DISTINCT FROM 'object'
        OR NEW."overtimeApplication"->>'confirmBaseExcludesOvertime' IS DISTINCT FROM 'true'
        OR NEW."overtimeApplication"->>'appliedById' IS NULL
        OR NEW."overtimeApplication"->>'quoteToken' IS NULL
        OR NEW."overtimeApplication"->>'quoteToken' !~ '^[0-9a-f]{64}$'
        OR NOT EXISTS (
          SELECT 1 FROM "User" u
          WHERE u."id" = NEW."overtimeApplication"->>'appliedById'
            AND u."companyId" = OLD."companyId"
            AND u."status" = 'ACTIVE'
            AND u."employeeId" IS DISTINCT FROM OLD."employeeId"
        )
        OR NEW."overtimeCorrectionTotal" IS DISTINCT FROM OLD."overtimeCorrectionTotal"
        OR NEW."overtimeCorrectionCount" IS DISTINCT FROM OLD."overtimeCorrectionCount"
        OR NEW."deductions" IS DISTINCT FROM OLD."deductions"
        OR NEW."allowances" <= OLD."allowances"
        OR NEW."netSalary" <= OLD."netSalary"
        OR NEW."overtimeApplication"->'quote'->'base'->>'basicSalary' IS DISTINCT FROM OLD."basicSalary"::text
        OR NEW."overtimeApplication"->'quote'->'base'->>'allowances' IS DISTINCT FROM OLD."allowances"::text
        OR NEW."overtimeApplication"->'quote'->'base'->>'deductions' IS DISTINCT FROM OLD."deductions"::text
        OR NEW."overtimeApplication"->'quote'->'base'->>'netSalary' IS DISTINCT FROM OLD."netSalary"::text
        OR NEW."overtimeApplication"->'quote'->'result'->>'basicSalary' IS DISTINCT FROM NEW."basicSalary"::text
        OR NEW."overtimeApplication"->'quote'->'result'->>'allowances' IS DISTINCT FROM NEW."allowances"::text
        OR NEW."overtimeApplication"->'quote'->'result'->>'deductions' IS DISTINCT FROM NEW."deductions"::text
        OR NEW."overtimeApplication"->'quote'->'result'->>'netSalary' IS DISTINCT FROM NEW."netSalary"::text THEN
        RAISE EXCEPTION 'Overtime application on corrected payroll must match a valid saved quote' USING ERRCODE = '23514';
      END IF;
    END IF;

    IF ROW(NEW."allowances", NEW."deductions", NEW."netSalary", NEW."overtimeCorrectionTotal", NEW."overtimeCorrectionCount")
       IS DISTINCT FROM ROW(OLD."allowances", OLD."deductions", OLD."netSalary", OLD."overtimeCorrectionTotal", OLD."overtimeCorrectionCount") THEN
      -- A corrected draft payroll may still receive its own overtime application.
      -- Permit only a server-built quote whose base matches OLD and result matches NEW.
      IF OLD."overtimeApplication" IS NULL AND NEW."overtimeApplication" IS NOT NULL THEN
        RETURN NEW;
      END IF;

      IF NOT EXISTS (
        SELECT 1 FROM "PayrollOvertimeCorrection" c
        WHERE c."companyId" = OLD."companyId" AND c."employeeId" = OLD."employeeId"
          AND c."targetPayrollId" = OLD."id" AND c."status" = 'APPLIED'
          AND c."appliedAt" = NEW."updatedAt"
          AND c."targetPayrollBefore" = jsonb_build_object(
            'allowances', OLD."allowances"::text,
            'deductions', OLD."deductions"::text,
            'netSalary', OLD."netSalary"::text,
            'overtimeCorrectionTotal', OLD."overtimeCorrectionTotal"::text,
            'overtimeCorrectionCount', OLD."overtimeCorrectionCount"
          )
          AND c."targetPayrollAfter" = jsonb_build_object(
            'allowances', NEW."allowances"::text,
            'deductions', NEW."deductions"::text,
            'netSalary', NEW."netSalary"::text,
            'overtimeCorrectionTotal', NEW."overtimeCorrectionTotal"::text,
            'overtimeCorrectionCount', NEW."overtimeCorrectionCount"
          )
      ) THEN
        RAISE EXCEPTION 'Applied overtime correction payroll values are immutable' USING ERRCODE = '23514';
      END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Payroll_protect_applied_overtime_corrections"
  BEFORE UPDATE OR DELETE ON "Payroll"
  FOR EACH ROW EXECUTE FUNCTION protect_applied_payroll_overtime_corrections();

-- Supabase browser-facing roles must not access payroll correction audit tables.
ALTER TABLE "PayrollOvertimeCorrection" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "PayrollOvertimeCorrectionEvent" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PayrollOvertimeCorrection", "PayrollOvertimeCorrectionEvent" FROM PUBLIC;
DO $$
DECLARE r TEXT;
BEGIN
  FOREACH r IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = r) THEN
      EXECUTE format('REVOKE ALL ON TABLE "PayrollOvertimeCorrection", "PayrollOvertimeCorrectionEvent" FROM %I', r);
    END IF;
  END LOOP;
END $$;

COMMIT;
