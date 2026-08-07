const express = require("express");
const { login, loginPreview, logout, getMe } = require("./auth.controller");
const { auth } = require("../../middleware/auth.middleware");
const {
  loginRateLimit,
  loginPreviewRateLimit,
} = require("../../middleware/rateLimit.middleware");

const router = express.Router();


router.use((_req, res, next) => {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("Pragma", "no-cache");
  next();
});

router.get("/login-preview", loginPreviewRateLimit, loginPreview);
router.post("/login", loginRateLimit, login);
router.post("/logout", logout);
router.get("/me", auth, getMe);

module.exports = router;
