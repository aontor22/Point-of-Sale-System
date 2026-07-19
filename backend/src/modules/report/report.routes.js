const express = require("express");

const {
  getReportOptions,
  getSalesReport,
  getPurchaseReport,
  getInventoryReport,
  getInvoiceReport,
  getSupplierReport,
  getCustomerReport,
  getProductReport,
  getExpenseReport,
  getIncomeReport,
  getTaxReport,
  getProfitLossReport,
  getAnnualReport,
  exportReport,
} = require("./report.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/options", auth, permission("reports.view"), getReportOptions);

router.get("/sales", auth, permission("reports.view"), getSalesReport);
router.get("/purchases", auth, permission("reports.view"), getPurchaseReport);
router.get("/inventory", auth, permission("reports.view"), getInventoryReport);
router.get("/invoices", auth, permission("reports.view"), getInvoiceReport);
router.get("/suppliers", auth, permission("reports.view"), getSupplierReport);
router.get("/customers", auth, permission("reports.view"), getCustomerReport);
router.get("/products", auth, permission("reports.view"), getProductReport);
router.get("/expenses", auth, permission("reports.view"), getExpenseReport);
router.get("/incomes", auth, permission("reports.view"), getIncomeReport);
router.get("/taxes", auth, permission("reports.view"), getTaxReport);
router.get("/profit-loss", auth, permission("reports.view"), getProfitLossReport);
router.get("/annual", auth, permission("reports.view"), getAnnualReport);
router.get(
  "/:reportKey/export",
  auth,
  permission("reports.export"),
  exportReport
);

module.exports = router;
