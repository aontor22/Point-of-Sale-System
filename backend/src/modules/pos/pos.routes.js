const express = require("express");

const {
  getPosOptions,
  getPosProducts,
  previewPosPromotions,
  createPosOrder,
  createPosScanSession,
  getPosScanSession,
  closePosScanSession,
  submitPosRemoteScan,
} = require("./pos.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const { posRemoteScanRateLimit } = require("../../middleware/rateLimit.middleware");

const router = express.Router();

router.post("/scan-sessions/:sessionId/scans", posRemoteScanRateLimit, submitPosRemoteScan);
router.post("/scan-sessions", auth, permission("pos.view"), permission("pos.scanner.manage"), createPosScanSession);
router.get("/scan-sessions/:sessionId", auth, permission("pos.view"), permission("pos.scanner.manage"), getPosScanSession);
router.delete("/scan-sessions/:sessionId", auth, permission("pos.view"), permission("pos.scanner.manage"), closePosScanSession);


router.get("/options", auth, permission("pos.view"), getPosOptions);
router.get("/products", auth, permission("pos.view"), getPosProducts);
router.post("/promotions/preview", auth, permission("pos.view"), previewPosPromotions);
router.post("/orders", auth, permission("pos.create"), createPosOrder);

module.exports = router;
