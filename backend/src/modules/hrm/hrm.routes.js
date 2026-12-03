const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission, anyPermission } = require("../../middleware/permission.middleware");
const { createImageUpload } = require("../../middleware/imageUpload.middleware");
const {
  getHrmOptions,
  getEmployeeOptions,
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  getPositions,
  createPosition,
  updatePosition,
  deletePosition,
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  getAttendance,
  getAttendanceOptions,
  createAttendance,
  updateAttendance,
  deleteAttendance,
  getShifts,
  createShift,
  updateShift,
  deleteShift,
  getLeaveOptions,
  getLeaves,
  createLeave,
  updateLeave,
  deleteLeave,
  getHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  getPayrollOptions,
  getPayrolls,
  createPayroll,
  updatePayroll,
  deletePayroll,
} = require("./hrm.controller");

const { createRateLimiter } = require("../../middleware/rateLimit.middleware");
const { registrationOptions, registrationVerify } = require("./attendance-passkey-registration.service");
const registrationIpLimit = createRateLimiter({ name: "attendance-register-ip", windowMs: 300000, max: 60 });
const registrationUserLimit = createRateLimiter({ name: "attendance-register-user", windowMs: 300000, max: 10,
  keyGenerator: req => `${req.user.companyId}:${req.user.id}` });

const { punchOptions, punchVerify, selfStatus, selfRevoke } = require("./attendance-passkey-punch.service");
const punchIpLimit = createRateLimiter({ name: "attendance-punch-ip", windowMs: 300000, max: 300 });
const punchUserLimit = createRateLimiter({ name: "attendance-punch-user", windowMs: 300000, max: 20,
  keyGenerator: req => `${req.user.companyId}:${req.user.id}` });

const selfStatusIpLimit = createRateLimiter({ name: "attendance-self-status-ip", windowMs: 300000, max: 300 });
const selfStatusUserLimit = createRateLimiter({ name: "attendance-self-status-user", windowMs: 300000, max: 60,
  keyGenerator: req => `${req.user.companyId}:${req.user.id}` });
const selfRevokeIpLimit = createRateLimiter({ name: "attendance-self-revoke-ip", windowMs: 300000, max: 60 });
const selfRevokeUserLimit = createRateLimiter({ name: "attendance-self-revoke-user", windowMs: 300000, max: 10,
  keyGenerator: req => `${req.user.companyId}:${req.user.id}` });

const router = express.Router();
const employeePhotoUpload = createImageUpload({
  fieldName: "photo",
  label: "employee photo",
});

router.get("/options", auth, permission("hrm.view"), getHrmOptions);

router.get("/employees/options", auth, anyPermission(["hrm.employees.view", "hrm.employees.create", "hrm.employees.update"]), getEmployeeOptions);
router.get("/employees", auth, permission("hrm.employees.view"), getEmployees);
router.post(
  "/employees",
  auth,
  permission("hrm.employees.create"),
  employeePhotoUpload,
  createEmployee
);
router.put(
  "/employees/:id",
  auth,
  permission("hrm.employees.update"),
  employeePhotoUpload,
  updateEmployee
);
router.delete("/employees/:id", auth, permission("hrm.employees.delete"), deleteEmployee);

// Self-service only: identity is taken from authenticated user, not the request body.
router.post("/attendance/passkeys/register/options", registrationIpLimit, auth, registrationUserLimit, registrationOptions);
router.post("/attendance/passkeys/register/verify", registrationIpLimit, auth, registrationUserLimit, registrationVerify);

router.post("/attendance/passkeys/punch/options", punchIpLimit, auth, punchUserLimit, punchOptions);
router.post("/attendance/passkeys/punch/verify", punchIpLimit, auth, punchUserLimit, punchVerify);

router.post("/attendance/passkeys/self/status", selfStatusIpLimit, auth, selfStatusUserLimit, selfStatus);
router.post("/attendance/passkeys/self/revoke", selfRevokeIpLimit, auth, selfRevokeUserLimit, selfRevoke);

router.get("/attendance/options", auth, permission("hrm.attendance.view"), getAttendanceOptions);
router.get("/attendance", auth, permission("hrm.attendance.view"), getAttendance);
const { getOvertimeDecision, createOvertimeDecision } = require("./attendance-overtime-decision.service");
router.get("/attendance/:id/overtime-decision", auth, permission("hrm.attendance.view"), permission("hrm.payroll.view"), getOvertimeDecision);
router.post("/attendance/:id/overtime-decision", auth, permission("hrm.attendance.view"), permission("hrm.payroll.view"), permission("hrm.attendance.manage"), permission("hrm.payroll.manage"), createOvertimeDecision);
router.post(
  "/attendance",
  auth,
  permission("hrm.attendance.create"),
  createAttendance
);
router.put(
  "/attendance/:id",
  auth,
  permission("hrm.attendance.update"),
  updateAttendance
);
router.delete(
  "/attendance/:id",
  auth,
  permission("hrm.attendance.delete"),
  deleteAttendance
);

router.get("/departments", auth, permission("hrm.departments.view"), getDepartments);
router.post("/departments", auth, permission("hrm.departments.create"), createDepartment);
router.put("/departments/:id", auth, permission("hrm.departments.update"), updateDepartment);
router.delete("/departments/:id", auth, permission("hrm.departments.delete"), deleteDepartment);

router.get("/designations", auth, permission("hrm.designations.view"), getPositions);
router.post("/designations", auth, permission("hrm.designations.create"), createPosition);
router.put("/designations/:id", auth, permission("hrm.designations.update"), updatePosition);
router.delete("/designations/:id", auth, permission("hrm.designations.delete"), deletePosition);

router.get("/shifts", auth, permission("hrm.shifts.view"), getShifts);
router.post("/shifts", auth, permission("hrm.shifts.create"), createShift);
router.put("/shifts/:id", auth, permission("hrm.shifts.update"), updateShift);
router.delete("/shifts/:id", auth, permission("hrm.shifts.delete"), deleteShift);

router.get("/leaves/options", auth, anyPermission(["hrm.leaves.view", "hrm.leaves.create", "hrm.leaves.update"]), getLeaveOptions);
router.get("/leaves", auth, permission("hrm.leaves.view"), getLeaves);
router.post("/leaves", auth, permission("hrm.leaves.create"), createLeave);
router.put("/leaves/:id", auth, permission("hrm.leaves.update"), updateLeave);
router.delete("/leaves/:id", auth, permission("hrm.leaves.delete"), deleteLeave);

router.get("/holidays", auth, permission("hrm.holidays.view"), getHolidays);
router.post("/holidays", auth, permission("hrm.holidays.create"), createHoliday);
router.put("/holidays/:id", auth, permission("hrm.holidays.update"), updateHoliday);
router.delete("/holidays/:id", auth, permission("hrm.holidays.delete"), deleteHoliday);

const { getPayrollOvertimeSummary } = require("./payroll-overtime-summary.service");
const { getPayrollAttendancePreview } = require("./payroll-attendance-preview.service");

router.get("/payroll/options", auth, anyPermission(["hrm.payroll.view", "hrm.payroll.create", "hrm.payroll.update"]), getPayrollOptions);
router.get("/payroll", auth, permission("hrm.payroll.view"), getPayrolls);
router.get("/payroll/:id/attendance-preview", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), getPayrollAttendancePreview);
router.get("/payroll/:id/overtime-summary", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), getPayrollOvertimeSummary);
const { getPayrollOvertimeApplication, quotePayrollOvertimeApplication, applyPayrollOvertimeApplication } = require("./payroll-overtime-application.service");
router.get("/payroll/:id/overtime-application", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), getPayrollOvertimeApplication);
router.post("/payroll/:id/overtime-application/quote", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), permission("hrm.payroll.manage"), permission("hrm.attendance.manage"), quotePayrollOvertimeApplication);
router.post("/payroll/:id/overtime-application", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), permission("hrm.payroll.manage"), permission("hrm.attendance.manage"), applyPayrollOvertimeApplication);
const {
  getPayrollOvertimeCorrections,
  requestPayrollOvertimeCorrection,
  reviewPayrollOvertimeCorrection,
  applyPayrollOvertimeCorrection,
} = require("./payroll-overtime-correction.service");
router.get("/payroll/:id/overtime-corrections", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), getPayrollOvertimeCorrections);
router.post("/payroll/:id/overtime-corrections", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), permission("hrm.payroll.manage"), permission("hrm.attendance.manage"), requestPayrollOvertimeCorrection);
router.post("/payroll/overtime-corrections/:correctionId/review", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), permission("hrm.payroll.manage"), permission("hrm.attendance.manage"), reviewPayrollOvertimeCorrection);
router.post("/payroll/overtime-corrections/:correctionId/apply", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), permission("hrm.payroll.manage"), permission("hrm.attendance.manage"), applyPayrollOvertimeCorrection);
router.post("/payroll", auth, permission("hrm.payroll.create"), createPayroll);
router.put("/payroll/:id", auth, permission("hrm.payroll.update"), updatePayroll);
router.delete("/payroll/:id", auth, permission("hrm.payroll.delete"), deletePayroll);

module.exports = router;
