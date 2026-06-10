const express = require("express");

const {
  getManageStock,
  getStockAdjustments,
  createStockAdjustment,
  updateStockAdjustment,
  deleteStockAdjustment,
  getStockTransfers,
  createStockTransfer,
  updateStockTransfer,
  deleteStockTransfer,
  getStockValuation,
} = require("./stock.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/manage", auth, permission("products.view"), getManageStock);

router.get("/adjustments", auth, permission("products.view"), getStockAdjustments);
router.post("/adjustments", auth, permission("products.update"), createStockAdjustment);
router.put("/adjustments/:id", auth, permission("products.update"), updateStockAdjustment);
router.delete("/adjustments/:id", auth, permission("products.delete"), deleteStockAdjustment);

router.get("/transfers", auth, permission("products.view"), getStockTransfers);
router.post("/transfers", auth, permission("products.update"), createStockTransfer);
router.put("/transfers/:id", auth, permission("products.update"), updateStockTransfer);
router.delete("/transfers/:id", auth, permission("products.delete"), deleteStockTransfer);

router.get("/valuation", auth, permission("products.view"), getStockValuation);

module.exports = router;