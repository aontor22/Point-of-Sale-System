const express = require("express");

const {
  getAdminDashboard,
  getAdminDashboard2,
  sendPlanReminder,
} = require("./dashboard.controller");

const { auth } = require("../../middleware/auth.middleware");

const router = express.Router();

router.get("/admin", auth, getAdminDashboard);
router.get("/admin2", auth, getAdminDashboard2);
router.post("/admin2/:companyId/reminder", auth, sendPlanReminder);

module.exports = router;
