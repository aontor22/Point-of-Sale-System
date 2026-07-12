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
router.post("/", auth, permission("roles.manage"), createRole);
router.put("/:id", auth, permission("roles.manage"), updateRole);
router.post("/:id/clone", auth, permission("roles.manage"), cloneRole);
router.delete("/:id", auth, permission("roles.manage"), deleteRole);

module.exports = router;
