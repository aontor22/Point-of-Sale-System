"use strict";
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };

const CONFLICT_SQL_STATES = new Set(["40001", "40P01", "23505"]);

function isPayrollConflict(error) {
  if (["P2034", "P2002"].includes(error?.code) || CONFLICT_SQL_STATES.has(error?.code)) return true;
  if (error?.code !== "P2010") return false;

  // Prisma's raw-query metadata varies between engine/driver-adapter versions.
  // Prefer structured SQLSTATEs over the rendered error message.
  const state = [
    error.meta?.driverAdapterError?.cause?.originalCode,
    error.meta?.driverAdapterError?.cause?.code,
    error.meta?.code,
    error.cause?.originalCode,
    error.cause?.code,
  ].map(value => typeof value === "number" ? String(value) : value)
    .find(value => typeof value === "string" && /^[0-9A-Z]{5}$/.test(value));
  if (state) return CONFLICT_SQL_STATES.has(state);

  // Some Prisma P2010 errors expose the SQLSTATE only in this exact
  // raw-query diagnostic envelope. Never match arbitrary constraint text.
  const match = typeof error.message === "string" &&
    error.message.match(/(?:^|\n)Raw query failed\. Code: `(40001|40P01|23505)`\./);
  return Boolean(match);
}

// Share PostgreSQL row locks with the existing serializable finance posting
// transactions. All legacy edits/deletes must hold the lock until commit.
async function payrollMutation(db, operation) {
  try {
    return await db.$transaction(operation, { isolationLevel: "Serializable" });
  } catch (error) {
    if (isPayrollConflict(error)) {
      fail(409, "Payroll changed concurrently or already exists; refresh and retry");
    }
    throw error;
  }
}

async function lockEditablePayroll(tx, companyId, id, message) {
  const rows = await tx.$queryRawUnsafe(
    `SELECT p."id", p."employeeId", p."accountingStatus", p."accrualJournalId", p."paymentJournalId",
            p."accruedAt", p."accountingPaidAt", p."overtimeApplication",
            EXISTS (
              SELECT 1 FROM "PayrollOvertimeCorrection" c
              WHERE c."companyId"=p."companyId" AND c."employeeId"=p."employeeId"
                AND c."targetPayrollId"=p."id" AND c."status"='APPLIED'
            ) AS "hasOvertimeCorrection"
     FROM "Payroll" p WHERE p."id"=$1 AND p."companyId"=$2 FOR UPDATE`,
    id, companyId);
  const row = rows[0];
  if (!row) fail(404, "Payroll not found");
  if (row.accountingStatus !== "UNPOSTED" || row.accrualJournalId != null || row.paymentJournalId != null ||
      row.accruedAt != null || row.accountingPaidAt != null) fail(409, message);
  if (row.overtimeApplication != null) fail(409, "Applied overtime payroll cannot be edited or deleted; review the saved application");
  if (row.hasOvertimeCorrection === true) fail(409, "Payroll with an applied overtime correction cannot be edited or deleted; review the correction history");
  return row;
}

module.exports = { payrollMutation, lockEditablePayroll };
