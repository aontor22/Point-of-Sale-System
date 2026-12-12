const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getDeletionRequestUserOptions,
  getDeleteAccountRequests,
  getDeleteAccountRequestById,
  createDeleteAccountRequest,
  updateDeleteAccountRequestStatus,
  deleteDeleteAccountRequest,
} = require("./deleteAccountRequest.controller");

const router = express.Router();

router.get("/", auth, permission("users.deletion-requests.view"), getDeleteAccountRequests);
router.get("/options", auth, permission("users.deletion-requests.create"), getDeletionRequestUserOptions);
router.get("/:id", auth, permission("users.deletion-requests.view"), getDeleteAccountRequestById);
router.post("/", auth, permission("users.deletion-requests.create"), createDeleteAccountRequest);
router.put("/:id/status", auth, permission("users.deletion-requests.review"), updateDeleteAccountRequestStatus);
router.delete("/:id", auth, permission("users.deletion-requests.delete"), deleteDeleteAccountRequest);

module.exports = router;
