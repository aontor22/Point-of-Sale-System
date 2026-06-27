const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getDeleteAccountRequests,
  getDeleteAccountRequestById,
  createDeleteAccountRequest,
  updateDeleteAccountRequestStatus,
  deleteDeleteAccountRequest,
} = require("./deleteAccountRequest.controller");

const router = express.Router();

router.get("/", auth, permission("users.view"), getDeleteAccountRequests);
router.get("/:id", auth, permission("users.view"), getDeleteAccountRequestById);
router.post("/", auth, permission("users.delete"), createDeleteAccountRequest);
router.put("/:id/status", auth, permission("users.delete"), updateDeleteAccountRequestStatus);
router.delete("/:id", auth, permission("users.delete"), deleteDeleteAccountRequest);

module.exports = router;
