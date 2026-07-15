const express = require("express");
const { login, loginPreview, getMe } = require("./auth.controller");
const { auth } = require("../../middleware/auth.middleware");
const {
  loginRateLimit,
  loginPreviewRateLimit,
} = require("../../middleware/rateLimit.middleware");

const router = express.Router();

router.get("/login-preview", loginPreviewRateLimit, loginPreview);
router.post("/login", loginRateLimit, login);
router.get("/me", auth, getMe);

module.exports = router;