const express = require("express");

const { getAdminDashboard2 } = require("./dashboard.controller");
const { auth } = require("../../middleware/auth.middleware");

const router = express.Router();

router.get("/admin2", auth, getAdminDashboard2);

module.exports = router;
