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

const router = express.Router();

router.get("/", auth, permission("users.view"), getUsers);
router.get("/:id", auth, permission("users.view"), getUserById);
router.post("/", auth, permission("users.create"), createUser);
router.put("/:id", auth, permission("users.update"), updateUser);
router.delete("/:id", auth, permission("users.delete"), deleteUser);

module.exports = router;
