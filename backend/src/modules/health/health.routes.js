const express = require("express");
const { getBasicHealth, getDetailedHealth } = require("./health.controller");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", getBasicHealth);
router.get("/details", auth, permission("settings.view"), getDetailedHealth);

module.exports = router;
