const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getAllSettings,
  getRuntimeSettingsPage,
  getSettingsPage,
  updateSettingsPage,
  resetSettingsPage,
  getCloudinaryUsage,
  getPublicWebsiteSettings,
  testSettingsEmail,
} = require("./settings.controller");

const { requireSettingsView, requireSettingsUpdate, requireRuntimeSettingsView } = require("./settings-access");
const { createRateLimiter } = require("../../middleware/rateLimit.middleware");
const emailTestActorLimit = createRateLimiter({ name: "settings-email-test-actor", windowMs: 300000, max: 3, keyGenerator: req => req.user.id });
const emailTestCompanyLimit = createRateLimiter({ name: "settings-email-test-company", windowMs: 300000, max: 10, keyGenerator: req => req.user.companyId || String(req.query?.companyId || req.body?.companyId || "platform") });
const router = express.Router();

router.get("/public/website", getPublicWebsiteSettings);
router.get("/", auth, permission("settings.view"), getAllSettings);
router.get("/cloudinary/usage", auth, permission("settings.cloudinary.view"), getCloudinaryUsage);
router.post("/system/email/test", auth, permission("settings.email.test"), emailTestActorLimit, emailTestCompanyLimit, testSettingsEmail);
router.get("/runtime/:section/:page", auth, requireRuntimeSettingsView, getRuntimeSettingsPage);
router.get("/:section/:page", auth, requireSettingsView, getSettingsPage);
router.put("/:section/:page", auth, requireSettingsUpdate, updateSettingsPage);
router.delete("/:section/:page", auth, requireSettingsUpdate, resetSettingsPage);

module.exports = router;
