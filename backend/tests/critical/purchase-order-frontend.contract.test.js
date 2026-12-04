"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const pagePath = path.join(projectRoot, "frontend/src/pages/purchase/PurchasesOrder.jsx");
const hookPath = path.join(
  projectRoot,
  "frontend/src/pages/purchase/logic/usePurchasesOrder.js"
);

const pageSource = fs.readFileSync(pagePath, "utf8");
const hookSource = fs.readFileSync(hookPath, "utf8");

test("active purchase order page is wired to the purchase-order hook", () => {
  assert.match(pageSource, /import\s+usePurchasesOrder\s+from\s+["']\.\/logic\/usePurchasesOrder["']/);
  assert.match(pageSource, /usePurchasesOrder\(\)/);
  assert.match(pageSource, /export\s+default\s+function\s+PurchasesOrder/);
});

test("purchase order hook uses the real purchase-order API service", () => {
  assert.match(hookSource, /\bgetPurchaseOrders\b/);
  assert.match(hookSource, /\bgetPurchaseOrderOptions\b/);
  assert.match(hookSource, /\bcreatePurchaseOrder\b/);
  assert.match(hookSource, /\bupdatePurchaseOrder\b/);
  assert.match(hookSource, /\bdeletePurchaseOrder\b/);
});

test("purchase order hook no longer depends on mock return data or API TODOs", () => {
  assert.doesNotMatch(hookSource, /PurchaseReturnData/);
  assert.doesNotMatch(hookSource, /TODO:\s*(POST|PATCH|PUT|replace with real API)/i);
});

test("purchase order filters and pagination are sent to the API", () => {
  assert.match(hookSource, /getPurchaseOrders\(\{/);
  assert.match(hookSource, /\bpage,/);
  assert.match(hookSource, /\blimit:\s*rowsPerPage/);
  assert.match(hookSource, /\bsupplierId:/);
  assert.match(hookSource, /\bstatus:/);
  assert.match(hookSource, /\bpriority:/);
  assert.match(hookSource, /\bstartDate:/);
  assert.match(hookSource, /\bendDate:/);
});

test("purchase order exports lazy-load heavy browser libraries from the active hook", () => {
  assert.match(hookSource, /loadSpreadsheetLibrary/);
  assert.match(hookSource, /loadPdfLibraries/);
  assert.doesNotMatch(hookSource, /import\s+\*\s+as\s+XLSX\s+from\s+["']xlsx["']/);
  assert.doesNotMatch(hookSource, /import\s+jsPDF\s+from\s+["']jspdf["']/);
});
