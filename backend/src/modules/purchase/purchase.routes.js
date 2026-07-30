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
  completePurchaseReturn,
} = require("./purchase.controller");

const {
  getLandedCostOptions,
  getLandedCosts,
  getLandedCost,
  createLandedCost,
  updateLandedCost,
  postLandedCost,
  cancelLandedCost,
  deleteLandedCost,
  exportLandedCost,
} = require("./landedCost.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/options", auth, permission("purchases.view"), getPurchaseOptions);

router.get(
  "/landed-costs/options",
  auth,
  permission("purchases.landed-cost.view"),
  getLandedCostOptions
);
router.get(
  "/landed-costs",
  auth,
  permission("purchases.landed-cost.view"),
  getLandedCosts
);
router.post(
  "/landed-costs",
  auth,
  permission("purchases.landed-cost.manage"),
  createLandedCost
);
router.get(
  "/landed-costs/:id/export",
  auth,
  permission("purchases.landed-cost.view"),
  exportLandedCost
);
router.post(
  "/landed-costs/:id/post",
  auth,
  permission("purchases.landed-cost.post"),
  postLandedCost
);
router.post(
  "/landed-costs/:id/cancel",
  auth,
  permission("purchases.landed-cost.manage"),
  cancelLandedCost
);
router.get(
  "/landed-costs/:id",
  auth,
  permission("purchases.landed-cost.view"),
  getLandedCost
);
router.put(
  "/landed-costs/:id",
  auth,
  permission("purchases.landed-cost.manage"),
  updateLandedCost
);
router.delete(
  "/landed-costs/:id",
  auth,
  permission("purchases.landed-cost.manage"),
  deleteLandedCost
);

router.get("/orders", auth, permission("purchases.view"), getPurchaseOrders);
router.post("/orders", auth, permission("purchases.create"), createPurchaseOrder);
router.put("/orders/:id", auth, permission("purchases.update"), updatePurchaseOrder);
router.delete("/orders/:id", auth, permission("purchases.delete"), deletePurchaseOrder);

router.get("/returns", auth, permission("purchases.view"), getPurchaseReturns);
router.post("/returns", auth, permission("purchases.create"), createPurchaseReturn);
router.put("/returns/:id", auth, permission("purchases.update"), updatePurchaseReturn);
router.post(
  "/returns/:id/complete",
  auth,
  permission("purchases.update"),
  completePurchaseReturn
);
router.delete("/returns/:id", auth, permission("purchases.delete"), deletePurchaseReturn);

router.get("/", auth, permission("purchases.view"), getPurchases);
router.post("/", auth, permission("purchases.create"), createPurchase);
router.put("/:id", auth, permission("purchases.update"), updatePurchase);
router.delete("/:id", auth, permission("purchases.delete"), deletePurchase);

module.exports = router;
