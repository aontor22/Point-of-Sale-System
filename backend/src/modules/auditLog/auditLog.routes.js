const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getAuditLogs,
  deleteAuditLog,
  pruneAuditLogs,
} = require("./auditLog.controller");

const router = express.Router();

router.get("/", auth, permission("auditLogs.view"), getAuditLogs);
router.delete("/:id", auth, permission("auditLogs.delete"), deleteAuditLog);
router.post("/prune", auth, permission("auditLogs.prune"), pruneAuditLogs);

module.exports = router;
