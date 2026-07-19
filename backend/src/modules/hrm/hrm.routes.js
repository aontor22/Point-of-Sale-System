const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const { createImageUpload } = require("../../middleware/imageUpload.middleware");
const {
  getHrmOptions,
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
  createAttendance,
  updateAttendance,
  deleteAttendance,
  getShifts,
  createShift,
  updateShift,
  deleteShift,
  getLeaves,
  createLeave,
  updateLeave,
  deleteLeave,
  getHolidays,
  createHoliday,
  updateHoliday,
  deleteHoliday,
  getPayrolls,
  createPayroll,
  updatePayroll,
  deletePayroll,
} = require("./hrm.controller");

const router = express.Router();
const employeePhotoUpload = createImageUpload({
  fieldName: "photo",
  label: "employee photo",
});

router.get("/options", auth, permission("hrm.view"), getHrmOptions);

router.get("/employees", auth, permission("hrm.view"), getEmployees);
router.post(
  "/employees",
  auth,
  permission("hrm.create"),
  employeePhotoUpload,
  createEmployee
);
router.put(
  "/employees/:id",
  auth,
  permission("hrm.update"),
  employeePhotoUpload,
  updateEmployee
);
router.delete("/employees/:id", auth, permission("hrm.delete"), deleteEmployee);

router.get("/attendance", auth, permission("hrm.view"), getAttendance);
router.post(
  "/attendance",
  auth,
  permission("hrm.attendance.manage"),
  createAttendance
);
router.put(
  "/attendance/:id",
  auth,
  permission("hrm.attendance.manage"),
  updateAttendance
);
router.delete(
  "/attendance/:id",
  auth,
  permission("hrm.attendance.manage"),
  deleteAttendance
);

router.get("/departments", auth, permission("hrm.view"), getDepartments);
router.post("/departments", auth, permission("hrm.create"), createDepartment);
router.put("/departments/:id", auth, permission("hrm.update"), updateDepartment);
router.delete("/departments/:id", auth, permission("hrm.delete"), deleteDepartment);

router.get("/designations", auth, permission("hrm.view"), getPositions);
router.post("/designations", auth, permission("hrm.create"), createPosition);
router.put("/designations/:id", auth, permission("hrm.update"), updatePosition);
router.delete("/designations/:id", auth, permission("hrm.delete"), deletePosition);

router.get("/shifts", auth, permission("hrm.view"), getShifts);
router.post("/shifts", auth, permission("hrm.create"), createShift);
router.put("/shifts/:id", auth, permission("hrm.update"), updateShift);
router.delete("/shifts/:id", auth, permission("hrm.delete"), deleteShift);

router.get("/leaves", auth, permission("hrm.view"), getLeaves);
router.post("/leaves", auth, permission("hrm.create"), createLeave);
router.put("/leaves/:id", auth, permission("hrm.update"), updateLeave);
router.delete("/leaves/:id", auth, permission("hrm.delete"), deleteLeave);

router.get("/holidays", auth, permission("hrm.view"), getHolidays);
router.post("/holidays", auth, permission("hrm.create"), createHoliday);
router.put("/holidays/:id", auth, permission("hrm.update"), updateHoliday);
router.delete("/holidays/:id", auth, permission("hrm.delete"), deleteHoliday);

router.get("/payroll", auth, permission("hrm.payroll.view"), getPayrolls);
router.post("/payroll", auth, permission("hrm.payroll.manage"), createPayroll);
router.put("/payroll/:id", auth, permission("hrm.payroll.manage"), updatePayroll);
router.delete("/payroll/:id", auth, permission("hrm.payroll.manage"), deletePayroll);

module.exports = router;
