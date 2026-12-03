const express = require("express");

const {
  getAdminDashboard,
  getAdminDashboard2,
  sendPlanReminder,
} = require("./dashboard.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/admin", auth, permission("dashboard.view"), getAdminDashboard);
router.get("/admin2", auth, permission("superadmin.view"), getAdminDashboard2);
router.post(
  "/admin2/:companyId/reminder",
  auth,
  permission("superadmin.manage"),
  sendPlanReminder
);

module.exports = router;
