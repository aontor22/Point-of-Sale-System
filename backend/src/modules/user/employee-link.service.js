"use strict";
const { hasPermission } = require("../../middleware/permission.middleware");
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const normalizeId = value => {
  if (value == null || value === "") return null;
  if (typeof value !== "string" || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) fail(400, "Invalid employee ID.");
  return value;
};

// Prisma may surface a PostgreSQL serialization failure directly from the
// driver adapter at transaction commit rather than wrapping it as P2034.
// Match structured conflict codes or the exact observed adapter error only.
function isEmployeeLinkConflict(error) {
  if (["P2034", "P2002", "P2003"].includes(error?.code)) return true;
  const states = new Set(["40001", "40P01", "23505", "23503"]);
  if (states.has(error?.code)) return true;
  const adapter = error?.code === "P2010" ? error.meta?.driverAdapterError : error;
  if (error?.code === "P2010" && states.has(error.meta?.code)) return true;
  if (adapter?.name !== "DriverAdapterError" && error?.code !== "P2010") return false;
  if (states.has(adapter?.cause?.originalCode) || states.has(adapter?.cause?.code)) return true;
  if (adapter?.cause?.kind === "TransactionWriteConflict") return true;
  return adapter?.name === "DriverAdapterError" && adapter.message === "TransactionWriteConflict";
}

// Only explicit employee-link mutations take the additional transaction path.
// Ordinary profile, image, role and status changes retain their existing path.
async function persistEmployeeLink(db, { actor, targetId, employeeId, expectedEmployeeId, roleType, inTransaction = false }, persist) {
  if (employeeId === undefined) return persist(db, {});
  const next = normalizeId(employeeId);
  const expected = expectedEmployeeId === undefined ? undefined : normalizeId(expectedEmployeeId);
  try {
    const run = async tx => {
      const current = targetId ? await tx.user.findFirst({ where: { id: targetId, companyId: actor.companyId || null },
        select: { id: true, employeeId: true, roleType: true, status: true } }) : null;
      if (targetId && !current) fail(404, "User not found.");
      const previous = current?.employeeId || null;
      if (expected !== undefined && previous !== expected) fail(409, "Employee link changed. Refresh users before continuing.");
      if (previous === next) return persist(tx, {});
      if (!actor.companyId || !hasPermission(actor, "hrm.employees.update") || targetId === actor.id)
        fail(403, "An authorized company administrator must change the employee link.");
      if (current?.roleType === "SUPER_ADMIN" || roleType === "SUPER_ADMIN") fail(400, "Global administrators cannot be linked for self-attendance.");
      if (next) {
        const employee = await tx.employee.findFirst({ where: { id: next, companyId: actor.companyId, status: "ACTIVE" }, select: { id: true } });
        if (!employee) fail(400, "Select an active employee in the same company.");
        const occupied = await tx.user.findFirst({ where: { companyId: actor.companyId, employeeId: next,
          ...(targetId ? { id: { not: targetId } } : {}) }, select: { id: true } });
        if (occupied) fail(409, "This employee is already linked to another login account.");
      }
      // The existing identity FKs protect all registered credentials and challenges.
      // Never silently discard credentials/history when a linked account is reassigned.
      if (previous && targetId) {
        const scope = { companyId: actor.companyId, userId: targetId, employeeId: previous };
        if (await tx.attendancePasskey.count({ where: scope }) || await tx.attendancePasskeyChallenge.count({ where: scope }))
          fail(409, "This account has attendance credential history. Contact an administrator for a reviewed reassignment.");
      }
      return persist(tx, { employeeId: next, ...(current ? { authVersion: { increment: 1 } } : {}) });
    };
    return inTransaction ? await run(db) : await db.$transaction(run, { isolationLevel: "Serializable" });
  } catch (error) {
    if (isEmployeeLinkConflict(error)) fail(409, "Employee link conflict. Refresh users and try again.");
    throw error;
  }
}
module.exports = { persistEmployeeLink };
