const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { anyPermission } = require("../../middleware/permission.middleware");
const {
  getAuditLogs,
  deleteAuditLog,
  pruneAuditLogs,
} = require("./auditLog.controller");

const router = express.Router();

router.get("/", auth, anyPermission(["auditLogs.view", "settings.view", "superadmin.view"]), getAuditLogs);
router.delete("/:id", auth, anyPermission(["auditLogs.delete", "settings.manage", "superadmin.manage"]), deleteAuditLog);
router.post("/prune", auth, anyPermission(["auditLogs.delete", "settings.manage", "superadmin.manage"]), pruneAuditLogs);

module.exports = router;
