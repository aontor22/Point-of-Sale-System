const express = require("express");
const { login, getMe } = require("./auth.controller");
const { auth } = require("../../middleware/auth.middleware");

const router = express.Router();

router.post("/login", login);
router.get("/me", auth, getMe);

module.exports = router;