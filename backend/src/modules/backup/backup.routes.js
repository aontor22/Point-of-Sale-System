const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const { exportCompanyBackup } = require("./backup.controller");

const router = express.Router();

router.get("/export", auth, permission("settings.update"), exportCompanyBackup);

module.exports = router;
