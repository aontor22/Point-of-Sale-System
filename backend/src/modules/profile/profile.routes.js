const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const {
  getProfile,
  updateProfile,
  updateProfilePassword,
} = require("./profile.controller");

const router = express.Router();

router.get("/", auth, getProfile);
router.put("/", auth, updateProfile);
router.put("/password", auth, updateProfilePassword);

module.exports = router;
