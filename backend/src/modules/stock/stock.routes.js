const express = require("express");

const {
  getManageStock,
  getStockAdjustmentOptions,
  getStockAdjustments,
  createStockAdjustment,
  updateStockAdjustment,
  deleteStockAdjustment,
  getStockTransfers,
  createStockTransfer,
  updateStockTransfer,
  deleteStockTransfer,
  getStockValuation,
  getStockBatches,
  createStockBatch,
  updateStockBatch,
  deleteStockBatch,
  getExpiringStockBatches,
} = require("./stock.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/manage", auth, permission("stock.view"), getManageStock);

router.get("/adjustments/options", auth, permission("stock.view"), getStockAdjustmentOptions);
router.get("/adjustments", auth, permission("stock.view"), getStockAdjustments);
router.post("/adjustments", auth, permission("stock.adjust"), createStockAdjustment);
router.put("/adjustments/:id", auth, permission("stock.adjust"), updateStockAdjustment);
router.delete("/adjustments/:id", auth, permission("stock.delete"), deleteStockAdjustment);

router.get("/transfers", auth, permission("stock.view"), getStockTransfers);
router.post("/transfers", auth, permission("stock.transfer"), createStockTransfer);
router.put("/transfers/:id", auth, permission("stock.transfer"), updateStockTransfer);
router.delete("/transfers/:id", auth, permission("stock.delete"), deleteStockTransfer);

router.get("/valuation", auth, permission("stock.view"), getStockValuation);

router.get("/batches", auth, permission("stock.view"), getStockBatches);
router.get("/batches/expiring", auth, permission("stock.view"), getExpiringStockBatches);
router.post("/batches", auth, permission("stock.adjust"), createStockBatch);
router.put("/batches/:id", auth, permission("stock.adjust"), updateStockBatch);
router.delete("/batches/:id", auth, permission("stock.delete"), deleteStockBatch);

module.exports = router;
