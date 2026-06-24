const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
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

router.get("/options", auth, getHrmOptions);

router.get("/employees", auth, getEmployees);
router.post("/employees", auth, createEmployee);
router.put("/employees/:id", auth, updateEmployee);
router.delete("/employees/:id", auth, deleteEmployee);

router.get("/attendance", auth, getAttendance);
router.post("/attendance", auth, createAttendance);
router.put("/attendance/:id", auth, updateAttendance);
router.delete("/attendance/:id", auth, deleteAttendance);

router.get("/departments", auth, getDepartments);
router.post("/departments", auth, createDepartment);
router.put("/departments/:id", auth, updateDepartment);
router.delete("/departments/:id", auth, deleteDepartment);

router.get("/designations", auth, getPositions);
router.post("/designations", auth, createPosition);
router.put("/designations/:id", auth, updatePosition);
router.delete("/designations/:id", auth, deletePosition);

router.get("/shifts", auth, getShifts);
router.post("/shifts", auth, createShift);
router.put("/shifts/:id", auth, updateShift);
router.delete("/shifts/:id", auth, deleteShift);

router.get("/leaves", auth, getLeaves);
router.post("/leaves", auth, createLeave);
router.put("/leaves/:id", auth, updateLeave);
router.delete("/leaves/:id", auth, deleteLeave);

router.get("/holidays", auth, getHolidays);
router.post("/holidays", auth, createHoliday);
router.put("/holidays/:id", auth, updateHoliday);
router.delete("/holidays/:id", auth, deleteHoliday);

router.get("/payroll", auth, getPayrolls);
router.post("/payroll", auth, createPayroll);
router.put("/payroll/:id", auth, updatePayroll);
router.delete("/payroll/:id", auth, deletePayroll);

module.exports = router;
