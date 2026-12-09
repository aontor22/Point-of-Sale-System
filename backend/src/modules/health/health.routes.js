"use strict";

const express = require("express");
const {
  getBasicHealth,
  getDetailedHealth,
  getLiveness,
  getReadiness,
} = require("./health.controller");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

// Backward-compatible lightweight process check.
router.get("/", getBasicHealth);
// Explicit probes for deployment platforms and uptime monitors.
router.get("/live", getLiveness);
router.get("/ready", getReadiness);
// Protected operational details for authorized settings users.
router.get("/details", auth, permission("settings.health.view"), getDetailedHealth);

module.exports = router;
