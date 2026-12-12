const express = require("express");

const {
  getRoles,
  getRoleById,
  getPermissions,
  createRole,
  updateRole,
  cloneRole,
  deleteRole,
} = require("./role.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/permissions", auth, permission("roles.view"), getPermissions);
router.get("/", auth, permission("roles.view"), getRoles);
router.get("/:id", auth, permission("roles.view"), getRoleById);
router.post("/", auth, permission("roles.create"), createRole);
router.put("/:id", auth, permission("roles.update"), updateRole);
router.post("/:id/clone", auth, permission("roles.clone"), cloneRole);
router.delete("/:id", auth, permission("roles.delete"), deleteRole);

module.exports = router;
