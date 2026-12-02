-- No backfill: legacy payroll amounts are untouched. Only explicitly applied overtime is frozen.
BEGIN;
SET LOCAL lock_timeout = '3s';
SET LOCAL statement_timeout = '120s';
ALTER TABLE "Payroll" ADD COLUMN "overtimeApplication" JSONB;
ALTER TABLE "Payroll" ADD CONSTRAINT "Payroll_overtimeApplication_object_check"
  CHECK ("overtimeApplication" IS NULL OR jsonb_typeof("overtimeApplication") = 'object');
CREATE FUNCTION protect_applied_payroll_overtime() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF OLD."overtimeApplication" IS NULL THEN
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
  END IF;
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Applied overtime payroll cannot be deleted' USING ERRCODE = '23514';
  END IF;
  IF ROW(NEW."id", NEW."companyId", NEW."employeeId", NEW."payrollMonth", NEW."basicSalary", NEW."allowances", NEW."deductions", NEW."netSalary", NEW."overtimeApplication")
     IS DISTINCT FROM ROW(OLD."id", OLD."companyId", OLD."employeeId", OLD."payrollMonth", OLD."basicSalary", OLD."allowances", OLD."deductions", OLD."netSalary", OLD."overtimeApplication") THEN
    RAISE EXCEPTION 'Applied overtime payroll financial history is immutable' USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER "Payroll_protect_applied_overtime" BEFORE UPDATE OR DELETE ON "Payroll"
FOR EACH ROW EXECUTE FUNCTION protect_applied_payroll_overtime();
COMMIT;
