const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getAllSettings,
  getSettingsPage,
  updateSettingsPage,
  resetSettingsPage,
} = require("./settings.controller");

const router = express.Router();

router.get("/", auth, permission("settings.view"), getAllSettings);
router.get("/:section/:page", auth, permission("settings.view"), getSettingsPage);
router.put("/:section/:page", auth, permission("settings.update"), updateSettingsPage);
router.delete("/:section/:page", auth, permission("settings.update"), resetSettingsPage);

module.exports = router;
