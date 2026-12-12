const express = require("express");

const {
  getSalesDashboard,
  getOnlineOrders,
  getPosOrders,
  getInvoices,
  getSalesReturns,
  getQuotations,
  getSplitHoldBills,
  getReturnExchange,
  getMultiPaymentSupport,
  getSaleById,
  returnSale,
  updateSaleStatus,
} = require("./sale.controller");

const {
  getSaleReturnContext,
  processSaleReturnExchange,
} = require("./returnExchange.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const requireSaleTenant = (req, res, next) => typeof req.user?.companyId === "string" && req.user.companyId.trim() ? next() : res.status(403).json({ success: false, code: "COMPANY_CONTEXT_REQUIRED", message: "Company context is required" });
const router = express.Router();

router.get("/dashboard", auth, permission("sales.view"), getSalesDashboard);

router.get("/online-orders", auth, permission("sales.view"), getOnlineOrders);
router.get("/pos-orders", auth, permission("sales.view"), getPosOrders);
router.get("/invoices", auth, permission("sales.view"), getInvoices);
router.get("/returns", auth, permission("sales.view"), getSalesReturns);
router.get("/quotations", auth, permission("sales.view"), getQuotations);

router.get(
  "/pos/split-hold-bills",
  auth,
  permission("sales.view"),
  getSplitHoldBills
);

router.get(
  "/pos/return-exchange",
  auth,
  permission("sales.view"),
  getReturnExchange
);

router.get(
  "/pos/multi-payment-support",
  auth,
  permission("sales.view"),
  getMultiPaymentSupport
);

router.get(
  "/:id/return-context",
  auth,
  permission("sales.view"),
  requireSaleTenant, getSaleReturnContext
);
router.post(
  "/:id/return-exchange",
  auth,
  permission("sales.return"), requireSaleTenant,
  processSaleReturnExchange
);
router.get("/:id", auth, permission("sales.view"), requireSaleTenant, getSaleById);
router.post("/:id/return", auth, permission("sales.return"), requireSaleTenant, returnSale);
router.patch("/:id/status", auth, permission("sales.status.update"), requireSaleTenant, updateSaleStatus);

module.exports = router;
