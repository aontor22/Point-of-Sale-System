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

const { requireReportTenant, requireReportExport, requireReportOptions } = require("./report-access");

const router = express.Router();

router.get("/options", auth, requireReportTenant, requireReportOptions, getReportOptions);

router.get("/sales", auth, requireReportTenant, permission("reports.sales.view"), getSalesReport);
router.get("/purchases", auth, requireReportTenant, permission("reports.purchases.view"), getPurchaseReport);
router.get("/inventory", auth, requireReportTenant, permission("reports.inventory.view"), getInventoryReport);
router.get("/invoices", auth, requireReportTenant, permission("reports.invoices.view"), getInvoiceReport);
router.get("/suppliers", auth, requireReportTenant, permission("reports.suppliers.view"), getSupplierReport);
router.get("/customers", auth, requireReportTenant, permission("reports.customers.view"), getCustomerReport);
router.get("/products", auth, requireReportTenant, permission("reports.products.view"), getProductReport);
router.get("/expenses", auth, requireReportTenant, permission("reports.expenses.view"), getExpenseReport);
router.get("/incomes", auth, requireReportTenant, permission("reports.incomes.view"), getIncomeReport);
router.get("/taxes", auth, requireReportTenant, permission("reports.taxes.view"), getTaxReport);
router.get("/profit-loss", auth, requireReportTenant, permission("reports.profit-loss.view"), getProfitLossReport);
router.get("/annual", auth, requireReportTenant, permission("reports.annual.view"), getAnnualReport);
router.get(
  "/:reportKey/export",
  auth,
  requireReportTenant,
  requireReportExport,
  exportReport
);

module.exports = router;
