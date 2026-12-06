const express = require("express");

const {
  getStockIntegrityReport,
  getManageStock,
  getManageStockOptions,
  getStockBatchOptions,
  createManageStock,
  updateManageStock,
  deleteManageStock,
  getStockAdjustmentOptions,
  getStockTransferOptions,
  getStockAdjustments,
  createStockAdjustment,
  updateStockAdjustment,
  deleteStockAdjustment,
  getStockTransfers,
  createStockTransfer,
  updateStockTransfer,
  deleteStockTransfer,
  getStockValuation,
  getStockValuationOptions,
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

const {
  getStockCountOptions,
  getStockCounts,
  getStockCount,
  createStockCount,
  startStockCount,
  addStockCountItem,
  updateStockCountItem,
  scanStockCountItem,
  submitStockCount,
  approveStockCount,
  reopenStockCount,
  cancelStockCount,
  postStockCount,
  exportStockCount,
} = require("./stockCount.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission, anyPermission } = require("../../middleware/permission.middleware");

const router = express.Router();


router.get("/counts/options", auth, permission("stock.count.view"), getStockCountOptions);
router.get("/counts", auth, permission("stock.count.view"), getStockCounts);
router.post("/counts", auth, permission("stock.count.create"), createStockCount);
router.get("/counts/:id", auth, permission("stock.count.view"), getStockCount);
router.get("/counts/:id/export", auth, permission("stock.count.view"), permission("stock.count.export"), exportStockCount);
router.post("/counts/:id/start", auth, permission("stock.count.record"), startStockCount);
router.post("/counts/:id/items", auth, permission("stock.count.record"), addStockCountItem);
router.put("/counts/:id/items/:itemId", auth, permission("stock.count.record"), updateStockCountItem);
router.post("/counts/:id/scan", auth, permission("stock.count.record"), scanStockCountItem);
router.post("/counts/:id/submit", auth, permission("stock.count.submit"), submitStockCount);
router.post("/counts/:id/approve", auth, permission("stock.count.approve"), approveStockCount);
router.post("/counts/:id/reopen", auth, permission("stock.count.reopen"), reopenStockCount);
router.post("/counts/:id/cancel", auth, permission("stock.count.cancel"), cancelStockCount);
router.post("/counts/:id/post", auth, permission("stock.count.post"), postStockCount);

router.get("/integrity", auth, permission("stock.view"), getStockIntegrityReport);
router.get("/manage/options", auth, permission("stock.manage.view"), getManageStockOptions);
router.get("/manage", auth, permission("stock.manage.view"), getManageStock);
router.post("/manage", auth, permission("products.create"), createManageStock);
router.put("/manage/:id", auth, permission("products.update"), permission("stock.manage.update"), updateManageStock);
router.delete("/manage/:id", auth, permission("products.delete"), deleteManageStock);

router.get("/adjustments/options", auth, permission("stock.adjustments.view"), getStockAdjustmentOptions);
router.get("/adjustments", auth, permission("stock.adjustments.view"), getStockAdjustments);
router.post("/adjustments", auth, permission("stock.adjustments.create"), createStockAdjustment);
router.put("/adjustments/:id", auth, permission("stock.adjustments.update"), updateStockAdjustment);
router.delete("/adjustments/:id", auth, permission("stock.adjustments.delete"), deleteStockAdjustment);

router.get("/transfers/options", auth, permission("stock.transfers.view"), permission("stock.transfers.create"), getStockTransferOptions);
router.get("/transfers", auth, permission("stock.transfers.view"), getStockTransfers);
router.post("/transfers", auth, permission("stock.transfers.create"), createStockTransfer);
router.put("/transfers/:id", auth, permission("stock.transfer"), updateStockTransfer);
router.delete("/transfers/:id", auth, permission("stock.delete"), deleteStockTransfer);

router.get("/valuation/options", auth, permission("stock.valuation.view"), getStockValuationOptions);
router.get("/valuation", auth, permission("stock.valuation.view"), getStockValuation);
router.post("/valuation", auth, permission("products.create"), createStockValuation);
router.put("/valuation/:id", auth, permission("stock.valuation.revalue"), updateStockValuation);
router.post("/valuation/:id/revalue", auth, permission("stock.valuation.revalue"), revalueStockValuation);
router.delete("/valuation/:id", auth, permission("products.delete"), deleteStockValuation);

router.get("/batches/options", auth, permission("stock.batches.view"), anyPermission(["stock.batches.create", "stock.batches.update"]), getStockBatchOptions);
router.get("/batches", auth, permission("stock.batches.view"), getStockBatches);
router.get("/batches/expiring", auth, permission("stock.batches.view"), getExpiringStockBatches);
router.post("/batches", auth, permission("stock.batches.create"), createStockBatch);
router.put("/batches/:id", auth, permission("stock.batches.update"), updateStockBatch);
router.delete("/batches/:id", auth, permission("stock.batches.delete"), deleteStockBatch);

module.exports = router;
