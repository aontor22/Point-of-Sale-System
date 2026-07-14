const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const { getBackupCompanies, exportCompanyBackup } = require("./backup.controller");

const router = express.Router();

router.get("/companies", auth, permission("settings.update"), getBackupCompanies);
router.get("/export", auth, permission("settings.update"), exportCompanyBackup);

module.exports = router;
