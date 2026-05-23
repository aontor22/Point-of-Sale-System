const express = require("express");
const {
  getWarehouses,
  getWarehouseById,
  createWarehouse,
  updateWarehouse,
  deleteWarehouse,
} = require("./warehouse.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("warehouses.view"), getWarehouses);
router.get("/:id", auth, permission("warehouses.view"), getWarehouseById);
router.post("/", auth, permission("warehouses.create"), createWarehouse);
router.put("/:id", auth, permission("warehouses.update"), updateWarehouse);
router.delete("/:id", auth, permission("warehouses.delete"), deleteWarehouse);

module.exports = router;