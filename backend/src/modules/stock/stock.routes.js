const express = require("express");

const {
  getStockIntegrityReport,
  getManageStock,
  createManageStock,
  updateManageStock,
  deleteManageStock,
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
  createStockValuation,
  updateStockValuation,
  revalueStockValuation,
  deleteStockValuation,
  getStockBatches,
  createStockBatch,
  updateStockBatch,
  deleteStockBatch,
  getExpiringStockBatches,
} = require("./stock.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/integrity", auth, permission("stock.view"), getStockIntegrityReport);
router.get("/manage", auth, permission("stock.view"), getManageStock);
router.post("/manage", auth, permission("products.create"), createManageStock);
router.put("/manage/:id", auth, permission("products.update"), updateManageStock);
router.delete("/manage/:id", auth, permission("products.delete"), deleteManageStock);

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
router.post("/valuation", auth, permission("products.create"), createStockValuation);
router.put("/valuation/:id", auth, permission("stock.adjust"), updateStockValuation);
router.post("/valuation/:id/revalue", auth, permission("stock.adjust"), revalueStockValuation);
router.delete("/valuation/:id", auth, permission("products.delete"), deleteStockValuation);

router.get("/batches", auth, permission("stock.view"), getStockBatches);
router.get("/batches/expiring", auth, permission("stock.view"), getExpiringStockBatches);
router.post("/batches", auth, permission("stock.adjust"), createStockBatch);
router.put("/batches/:id", auth, permission("stock.adjust"), updateStockBatch);
router.delete("/batches/:id", auth, permission("stock.delete"), deleteStockBatch);

module.exports = router;
