const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const { createImageUpload } = require("../../middleware/imageUpload.middleware");
const {
  getProfile,
  updateProfile,
  updateProfilePassword,
} = require("./profile.controller");

const router = express.Router();
const profileAvatarUpload = createImageUpload({
  fieldName: "avatar",
  label: "profile avatar",
});

router.get("/", auth, getProfile);
router.put("/", auth, permission("profile.update"), profileAvatarUpload, updateProfile);
router.put("/password", auth, updateProfilePassword);

module.exports = router;
