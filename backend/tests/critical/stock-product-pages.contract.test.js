"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const backendRoot = path.join(projectRoot, "backend");

const read = (relativePath) =>
  fs.readFileSync(path.join(projectRoot, relativePath), "utf8");

const routeSource = read("backend/src/modules/stock/stock.routes.js");
const stockControllerSource = read(
  "backend/src/modules/stock/stock.controller.js"
);
const productControllerSource = read(
  "backend/src/modules/product/product.controller.js"
);
const serviceSource = read("frontend/src/services/stockService.js");
const manageHookSource = read("frontend/src/pages/stock/logic/useManageStock.js");
const valuationHookSource = read(
  "frontend/src/pages/stock/logic/useStockValuation.js"
);
const valuationPageSource = read(
  "frontend/src/pages/stock/StockValuationReport.jsx"
);

test("Manage Stock quantity changes create batch-backed adjustments", () => {
  assert.match(
    routeSource,
    /router\.put\("\/manage\/:id",\s*auth,\s*permission\("products\.update"\),\s*permission\("stock\.manage\.update"\),\s*updateManageStock\)/
  );
  assert.match(stockControllerSource, /const updateManageStock = async/);
  assert.match(stockControllerSource, /tx\.stockAdjustment\.create/);
  assert.match(stockControllerSource, /await applyStockEffect\(tx/);
  assert.match(
    stockControllerSource,
    /multiple batches[\s\S]*Use Stock Adjustment and select the exact batch/
  );
  assert.match(
    stockControllerSource,
    /Stock location cannot be changed while inventory is on hand/
  );
  assert.match(stockControllerSource, /movementCorrection/);
  assert.doesNotMatch(
    stockControllerSource,
    /const updateManageStock\s*=\s*updateStockProduct/
  );
});

test("product creation and spreadsheet import create opening batches atomically", () => {
  assert.match(productControllerSource, /createProductWithOpeningStock/);
  assert.match(productControllerSource, /tx\.productBatch\.create/);
  assert.match(productControllerSource, /tx\.stockMovement\.create/);
  assert.match(
    productControllerSource,
    /prisma\.\$transaction\(\(tx\) =>[\s\S]*createProductWithOpeningStock/
  );
  assert.match(
    productControllerSource,
    /for \(const row[\s\S]*prisma\.\$transaction\(\(tx\) =>[\s\S]*createProductWithOpeningStock/
  );
});

test("direct product quantity overwrite and unsafe product deletion are blocked", () => {
  assert.match(
    productControllerSource,
    /Product quantity cannot be overwritten directly/
  );
  assert.doesNotMatch(
    productControllerSource,
    /\.\.\.\(quantity !== undefined && \{ quantity:/
  );
  assert.match(productControllerSource, /prisma\.productBatch\.count/);
  assert.match(productControllerSource, /prisma\.stockMovement\.count/);
  assert.match(
    productControllerSource,
    /has stock or transaction history and cannot be deleted/
  );
  assert.match(
    productControllerSource,
    /Product stock location cannot be changed while inventory is on hand/
  );
});

test("Stock Valuation is read-only for quantity and uses a dedicated revaluation API", () => {
  assert.match(
    routeSource,
    /router\.post\("\/valuation\/:id\/revalue",\s*auth,\s*permission\("stock\.valuation\.revalue"\),\s*revalueStockValuation\)/
  );
  assert.match(stockControllerSource, /const revalueStockValuation = async/);
  assert.match(stockControllerSource, /action: "STOCK_REVALUATION"/);
  assert.match(stockControllerSource, /tx\.productBatch\.updateMany/);
  assert.match(stockControllerSource, /quantity: 0/);
  assert.match(
    serviceSource,
    /api\.post\(`\/stock\/valuation\/\$\{id\}\/revalue`,\s*payload\)/
  );
  assert.match(
    valuationHookSource,
    /name: "qty"[\s\S]*disabled: true/
  );
  assert.match(valuationHookSource, /revalueStockValuation\(/);
  assert.doesNotMatch(valuationPageSource, /Add stock valuation item/);
  assert.doesNotMatch(valuationPageSource, />Delete</);
});

test("stock pages use server-side pagination and validated imports", () => {
  assert.match(manageHookSource, /page,\s*\n\s*limit: rowsPerPage/);
  assert.match(manageHookSource, /categoryId: category/);
  assert.match(valuationHookSource, /page,\s*\n\s*limit: rowsPerPage/);
  assert.doesNotMatch(manageHookSource, /limit:\s*500/);
  assert.doesNotMatch(valuationHookSource, /limit:\s*500/);
  assert.match(serviceSource, /api\.post\("\/products\/import",\s*formData/);
  assert.match(manageHookSource, /formData\.append\("file",\s*files\[0\]\)/);
  assert.ok(
    manageHookSource.includes("const allowedExt = /\\.(csv|xls|xlsx)$/i;"),
    "Spreadsheet import must allow only CSV, XLS, and XLSX"
  );
});
