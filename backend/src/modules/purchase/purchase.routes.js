const express = require("express");

const {
  getPurchaseOptions,
  getPurchases,
  createPurchase,
  updatePurchase,
  deletePurchase,
  getPurchaseOrders,
  createPurchaseOrder,
  updatePurchaseOrder,
  deletePurchaseOrder,
  getPurchaseReturns,
  createPurchaseReturn,
  updatePurchaseReturn,
  deletePurchaseReturn,
} = require("./purchase.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/options", auth, permission("purchases.view"), getPurchaseOptions);

router.get("/orders", auth, permission("purchases.view"), getPurchaseOrders);
router.post("/orders", auth, permission("purchases.create"), createPurchaseOrder);
router.put("/orders/:id", auth, permission("purchases.create"), updatePurchaseOrder);
router.delete("/orders/:id", auth, permission("purchases.create"), deletePurchaseOrder);

router.get("/returns", auth, permission("purchases.view"), getPurchaseReturns);
router.post("/returns", auth, permission("purchases.create"), createPurchaseReturn);
router.put("/returns/:id", auth, permission("purchases.create"), updatePurchaseReturn);
router.delete("/returns/:id", auth, permission("purchases.create"), deletePurchaseReturn);

router.get("/", auth, permission("purchases.view"), getPurchases);
router.post("/", auth, permission("purchases.create"), createPurchase);
router.put("/:id", auth, permission("purchases.create"), updatePurchase);
router.delete("/:id", auth, permission("purchases.create"), deletePurchase);

module.exports = router;
