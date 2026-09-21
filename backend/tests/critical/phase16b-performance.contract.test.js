"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const projectRoot = path.resolve(__dirname, "../../..");
const read = (relative) => fs.readFileSync(path.join(projectRoot, relative), "utf8");

const schema = () => read("backend/prisma/schema.prisma");
const migration = () => read("backend/prisma/migrations/20260807170000_phase16b_performance_indexes/migration.sql");

test("high-volume tenant tables have company/date/filter indexes", () => {
  const source = schema();
  for (const pattern of [
    /model Product[\s\S]*@@index\(\[companyId, createdAt\]\)/,
    /model Product[\s\S]*@@index\(\[companyId, status, quantity\]\)/,
    /model Sale[\s\S]*@@index\(\[companyId, createdAt\]\)/,
    /model Sale[\s\S]*@@index\(\[companyId, status, createdAt\]\)/,
    /model Purchase[\s\S]*@@index\(\[companyId, createdAt\]\)/,
    /model Purchase[\s\S]*@@index\(\[companyId, supplierId, createdAt\]\)/,
    /model Payment[\s\S]*@@index\(\[companyId, paidAt\]\)/,
    /model Expense[\s\S]*@@index\(\[companyId, status, expenseDate\]\)/,
    /model Income[\s\S]*@@index\(\[companyId, status, incomeDate\]\)/,
    /model SaleItem[\s\S]*@@index\(\[saleId\]\)/,
    /model SaleItem[\s\S]*@@index\(\[productId\]\)/,
  ]) assert.match(source, pattern);
});

test("performance migration includes expression indexes used by Super Admin analytics", () => {
  const source = migration();
  assert.match(source, /normalizedCurrency_purchaseDate_idx/);
  assert.match(source, /UPPER\(COALESCE\(NULLIF\(BTRIM\("currency"\), ''\), 'USD'\)\)/);
  assert.match(source, /lowerStatus_purchaseDate_idx/);
  assert.match(source, /LOWER\("status"\)/);
  assert.match(source, /lowerSubscriptionStatus_expiryDate_idx/);
  assert.match(source, /SaleItem_saleId_idx/);
  assert.match(source, /SaleItem_productId_idx/);
  assert.doesNotMatch(source, /\b(?:DROP|DELETE|TRUNCATE)\b/i);
  assert.doesNotMatch(source, /ALTER\s+TABLE[\s\S]*DROP/i);
});

test("high-volume product and sales pages use bounded server pagination", () => {
  const products = read("backend/src/modules/product/product.controller.js");
  const sales = read("backend/src/modules/sale/sale.controller.js");
  const productHook = read("frontend/src/pages/inventory/logic/useProductsPage.js");
  const lowStockHook = read("frontend/src/pages/inventory/logic/useLowStockPage.js");
  const expiredHook = read("frontend/src/pages/inventory/logic/useExpiredProducts.js");
  const salesHook = read("frontend/src/pages/sales/logic/useSalesPage.js");

  assert.match(products, /normalizePagination\(page, limit, 500\)/);
  assert.match(products, /Math\.min\(maxLimit/);
  assert.match(sales, /Math\.min\(100, Math\.max\(Number\.parseInt\(req\.query\.limit/);
  assert.doesNotMatch(productHook, /getProducts\(\{ page: 1, limit: 1000 \}\)/);
  assert.match(productHook, /page: targetPage/);
  assert.match(lowStockHook, /page,[\s\S]*?limit: rowsPerPage/);
  assert.match(expiredHook, /page,[\s\S]*?limit: rowsPerPage/);
  assert.match(salesHook, /page,[\s\S]*?limit: rowsPerPage/);
});

test("admin and sales dashboards avoid unbounded detail reads", () => {
  const source = read("backend/src/modules/dashboard/dashboard.controller.js");
  const adminBlock = source.slice(source.indexOf("const getAdminDashboard ="), source.indexOf("const getAdminDashboard2 ="));
  assert.match(source, /DASHBOARD_SALE_SELECT/);
  assert.match(source, /DASHBOARD_PURCHASE_SELECT/);
  assert.match(source, /DASHBOARD_PAYMENT_SELECT/);
  assert.match(source, /DASHBOARD_EXPENSE_SELECT/);
  assert.doesNotMatch(adminBlock, /prisma\.income\.findMany/);
  assert.doesNotMatch(adminBlock, /prisma\.customer\.findMany/);
  assert.match(adminBlock, /prisma\.customer\.count/);
  assert.doesNotMatch(adminBlock, /payments:\s*true/);

  const salesController = read("backend/src/modules/sale/sale.controller.js");
  const salesDashboardBlock = salesController.slice(
    salesController.indexOf("const getSalesDashboard ="),
    salesController.indexOf("const getSalesListByConfig =")
  );
  assert.match(salesDashboardBlock, /prisma\.\$queryRaw/);
  assert.doesNotMatch(salesDashboardBlock, /prisma\.saleItem\.findMany/);
  assert.doesNotMatch(salesDashboardBlock, /prisma\.saleExchangeItem\.findMany/);
  assert.doesNotMatch(salesDashboardBlock, /yearlySales\.forEach/);
  assert.doesNotMatch(salesDashboardBlock, /countrySales\.forEach/);
});

test("heavy export and scanner libraries are loaded on demand", () => {
  const exportLoader = read("frontend/src/utils/exportLibraries.js");
  assert.match(exportLoader, /import\("xlsx"\)/);
  assert.match(exportLoader, /import\("jspdf"\)/);
  assert.match(exportLoader, /import\("jspdf-autotable"\)/);

  const scanner = read("frontend/src/components/ui/pos/PosScannerModal.jsx");
  assert.match(scanner, /await import\("html5-qrcode"\)/);
  assert.doesNotMatch(scanner, /^import .*html5-qrcode/m);

  const eagerExportImport = /^import .*?(?:jspdf|xlsx)/m;
  const exportFiles = [
    "frontend/src/utils/superAdminExport.js",
    "frontend/src/pages/inventory/logic/useCategory.js",
    "frontend/src/pages/inventory/logic/useBrand.js",
    "frontend/src/pages/inventory/logic/useProductsPage.js",
    "frontend/src/pages/inventory/logic/useExpiredProducts.js",
    "frontend/src/pages/purchase/logic/usePurchases.js",
    "frontend/src/pages/purchase/logic/usePurchasesOrder.js",
    "frontend/src/pages/purchase/logic/usePurchasesReturn.js",
    "frontend/src/pages/sales/logic/useSalesPage.js",
    "frontend/src/pages/stock/logic/useStockAdjustment.js",
    "frontend/src/pages/stock/logic/useManageStock.js",
    "frontend/src/pages/stock/logic/useStockTransfer.js",
  ];
  exportFiles.forEach((file) => assert.doesNotMatch(read(file), eagerExportImport, file));
});

test("full-data exports fetch bounded pages with limited concurrency", () => {
  const superAdminExport = read("frontend/src/utils/superAdminExport.js");
  const productHook = read("frontend/src/pages/inventory/logic/useProductsPage.js");
  const expiredHook = read("frontend/src/pages/inventory/logic/useExpiredProducts.js");
  const salesHook = read("frontend/src/pages/sales/logic/useSalesPage.js");

  for (const source of [superAdminExport, productHook, expiredHook, salesHook]) {
    assert.match(source, /const concurrency = 4/);
    assert.match(source, /Promise\.all/);
  }
  assert.match(superAdminExport, /export const exportSuperAdminRows = async/);
});
