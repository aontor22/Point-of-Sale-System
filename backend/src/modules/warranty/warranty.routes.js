const express = require("express");
const {
  getWarranties,
  getWarrantyById,
  createWarranty,
  updateWarranty,
  deleteWarranty,
} = require("./warranty.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("warranties.view"), getWarranties);
router.get("/:id", auth, permission("warranties.view"), getWarrantyById);
router.post("/", auth, permission("warranties.create"), createWarranty);
router.put("/:id", auth, permission("warranties.update"), updateWarranty);
router.delete("/:id", auth, permission("warranties.delete"), deleteWarranty);

module.exports = router;