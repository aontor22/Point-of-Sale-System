"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const pagePath = path.join(
  projectRoot,
  "src/pages/purchase/logic/PurchasesOrder.jsx"
);
const source = fs.readFileSync(pagePath, "utf8");

test("purchase order page uses the real purchase-order API service", () => {
  assert.match(source, /\bgetPurchaseOrders\b/);
  assert.match(source, /\bgetPurchaseOptions\b/);
  assert.match(source, /\bcreatePurchaseOrder\b/);
  assert.match(source, /\bupdatePurchaseOrder\b/);
  assert.match(source, /\bdeletePurchaseOrder\b/);
});

test("purchase order page no longer depends on mock return data or API TODOs", () => {
  assert.doesNotMatch(source, /PurchaseReturnData/);
  assert.doesNotMatch(source, /TODO:\s*(POST|PATCH|PUT|replace with real API)/i);
  assert.doesNotMatch(source, /export\s+default\s+function\s+SaleReports/);
  assert.match(source, /export\s+default\s+function\s+PurchasesOrder/);
});

test("purchase order filters and pagination are sent to the API", () => {
  assert.match(source, /getPurchaseOrders\(\{/);
  assert.match(source, /\bpage,/);
  assert.match(source, /\blimit:\s*rowsPerPage/);
  assert.match(source, /\bsupplierId:/);
  assert.match(source, /\bstatus:/);
  assert.match(source, /\bpriority:/);
  assert.match(source, /\bstartDate:/);
  assert.match(source, /\bendDate:/);
});
