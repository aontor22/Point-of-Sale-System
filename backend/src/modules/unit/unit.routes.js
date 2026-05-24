const express = require("express");
const {
  getUnits,
  getUnitById,
  createUnit,
  updateUnit,
  deleteUnit,
} = require("./unit.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("units.view"), getUnits);
router.get("/:id", auth, permission("units.view"), getUnitById);
router.post("/", auth, permission("units.create"), createUnit);
router.put("/:id", auth, permission("units.update"), updateUnit);
router.delete("/:id", auth, permission("units.delete"), deleteUnit);

module.exports = router;