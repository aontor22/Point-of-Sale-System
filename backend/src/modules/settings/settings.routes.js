const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getAllSettings,
  getSettingsPage,
  updateSettingsPage,
  resetSettingsPage,
  getCloudinaryUsage,
  getPublicWebsiteSettings,
  testSettingsEmail,
} = require("./settings.controller");

const router = express.Router();

router.get("/public/website", getPublicWebsiteSettings);
router.get("/", auth, permission("settings.view"), getAllSettings);
router.get("/cloudinary/usage", auth, permission("settings.view"), getCloudinaryUsage);
router.post("/system/email/test", auth, permission("settings.update"), testSettingsEmail);
router.get("/:section/:page", auth, permission("settings.view"), getSettingsPage);
router.put("/:section/:page", auth, permission("settings.update"), updateSettingsPage);
router.delete("/:section/:page", auth, permission("settings.update"), resetSettingsPage);

module.exports = router;
