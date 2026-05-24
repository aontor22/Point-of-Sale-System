const express = require("express");
const {
  getSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  deleteSupplier,
} = require("./supplier.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("suppliers.view"), getSuppliers);
router.get("/:id", auth, permission("suppliers.view"), getSupplierById);
router.post("/", auth, permission("suppliers.create"), createSupplier);
router.put("/:id", auth, permission("suppliers.update"), updateSupplier);
router.delete("/:id", auth, permission("suppliers.delete"), deleteSupplier);

module.exports = router;