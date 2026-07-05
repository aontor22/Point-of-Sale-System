const express = require("express");
const { login, loginPreview, getMe } = require("./auth.controller");
const { auth } = require("../../middleware/auth.middleware");

const router = express.Router();

router.get("/login-preview", loginPreview);
router.post("/login", login);
router.get("/me", auth, getMe);

module.exports = router;