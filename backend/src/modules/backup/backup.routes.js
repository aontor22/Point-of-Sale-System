const express = require("express");
const multer = require("multer");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getBackupCompanies,
  getBackupHistory,
  getStoredBackupDownload,
  previewBackupRestore,
  exportCompanyBackup,
} = require("./backup.controller");
const {
  getRecoveryStatus,
  verifyStoredBackup,
} = require("./backup.recovery.controller");

const router = express.Router();

const backupUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 25 * 1024 * 1024,
    files: 1,
    fields: 10,
    parts: 11,
    fieldSize: 256 * 1024,
  },
  fileFilter: (_req, file, callback) => {
    const isJson =
      file.mimetype === "application/json" ||
      file.mimetype === "text/json" ||
      file.originalname.toLowerCase().endsWith(".json");

    if (!isJson) {
      return callback(new Error("Only JSON backup files are supported"));
    }

    callback(null, true);
  },
});

router.get("/companies", auth, permission("settings.update"), getBackupCompanies);
router.get("/history", auth, permission("settings.update"), getBackupHistory);
router.get("/recovery-status", auth, permission("settings.update"), getRecoveryStatus);
router.post(
  "/history/:backupId/verify",
  auth,
  permission("settings.update"),
  verifyStoredBackup
);
router.get(
  "/history/:backupId/download",
  auth,
  permission("settings.update"),
  getStoredBackupDownload
);
router.post("/restore/preview", auth, permission("settings.update"), backupUpload.single("backup"), previewBackupRestore);
router.get("/export", auth, permission("settings.update"), exportCompanyBackup);

module.exports = router;
