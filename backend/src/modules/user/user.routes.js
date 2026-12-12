const express = require("express");

const {
  getUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
} = require("./user.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const { createImageUpload } = require("../../middleware/imageUpload.middleware");

const router = express.Router();
const userAvatarUpload = createImageUpload({
  fieldName: "avatar",
  label: "user avatar",
});

router.get("/", auth, permission("users.view"), getUsers);
router.get("/:id", auth, permission("users.view"), getUserById);
router.post("/", auth, permission("users.create"), userAvatarUpload, createUser);
router.put("/:id", auth, permission("users.update"), userAvatarUpload, updateUser);
router.delete("/:id", auth, permission("users.status.deactivate"), deleteUser);

module.exports = router;
