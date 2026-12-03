"use strict";
const { hasPermission } = require("../../middleware/permission.middleware");
const employeeLookupSelect = Object.freeze({ id: true, fullName: true, employeeNo: true });
const attendanceEmployeeSelect = Object.freeze({ ...employeeLookupSelect, photo: true,
  department: { select: { name: true } }, position: { select: { title: true } } });
const canViewEmployees = actor => hasPermission(actor, "hrm.employees.view");
function attendanceEmployeeForActor(row, actor) {
  if (canViewEmployees(actor) || !row.employee) return row;
  const { id, fullName, employeeNo, photo, department, position } = row.employee;
  return { ...row, employee: { id, fullName, employeeNo, photo,
    ...(department !== undefined && { department: department ? { name: department.name } : null }),
    ...(position !== undefined && { position: position ? { title: position.title } : null }) } };
}
function employeeMutationForActor(employee, actor) {
  return canViewEmployees(actor) ? employee : { id: employee.id };
}
// Reject newly supplied foreign references before image processing or writes.
// Empty and omitted values keep the existing clear/preserve semantics.
async function validateEmployeeReferences(db, companyId, body) {
  for (const [field, model, label] of [["departmentId", "department", "Department"], ["positionId", "position", "Designation"]]) {
    const id = body[field];
    if (id === undefined || id === null || id === "") continue;
    if (typeof id !== "string" || !await db[model].findFirst({ where: { id, companyId }, select: { id: true } })) {
      throw Object.assign(new Error(`${label} not found for this company`), { statusCode: 400 });
    }
  }
}
// References may be read as form choices without granting reference-resource CRUD.
async function employeeFormOptions(db, companyId) {
  const [departments, positions, shifts] = await Promise.all([
    db.department.findMany({ where: { companyId }, select: { id: true, name: true, status: true }, orderBy: { name: "asc" } }),
    db.position.findMany({ where: { companyId }, select: { id: true, title: true, status: true }, orderBy: { title: "asc" } }),
    db.shift.findMany({ where: { companyId }, select: { id: true, name: true, status: true, startTime: true, endTime: true, lateGraceMinutes: true }, orderBy: { name: "asc" } }),
  ]);
  return { departments, positions, shifts };
}
module.exports = { employeeLookupSelect, attendanceEmployeeSelect, canViewEmployees, attendanceEmployeeForActor, employeeMutationForActor, validateEmployeeReferences, employeeFormOptions };
