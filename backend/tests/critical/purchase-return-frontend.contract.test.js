"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(projectRoot, file), "utf8");
const appSource = read("frontend/src/App.jsx");
const pageSource = read("frontend/src/pages/purchase/PurchasesReturn.jsx");
const hookSource = read("frontend/src/pages/purchase/logic/usePurchasesReturn.js");
const serviceSource = read("frontend/src/services/purchaseService.js");
const dynamicFormSource = read("frontend/src/components/common/DynamicFormModal.jsx");

test("purchase return route uses the connected page and real API hook", () => {
  assert.match(appSource, /import\(["']\.\/pages\/purchase\/PurchasesReturn["']\)/);
  assert.match(pageSource, /usePurchasesReturn\s+from\s+["']\.\/logic\/usePurchasesReturn["']/);
  assert.match(hookSource, /\bgetPurchaseReturns\b/);
  assert.match(hookSource, /\bgetPurchaseReturnOptions\b/);
  assert.match(hookSource, /\bcreatePurchaseReturn\b/);
  assert.match(hookSource, /\bupdatePurchaseReturn\b/);
  assert.match(hookSource, /\bdeletePurchaseReturn\b/);
  assert.match(hookSource, /\bcompletePurchaseReturn\b/);
});

test("purchase return hook uses server pagination instead of loading 500 rows", () => {
  assert.match(hookSource, /getPurchaseReturns\(\{/);
  assert.match(hookSource, /\bpage,/);
  assert.match(hookSource, /\blimit:\s*rowsPerPage/);
  assert.match(hookSource, /const\s+paginatedRows\s*=\s*rows/);
  assert.doesNotMatch(hookSource, /limit:\s*500/);
  assert.doesNotMatch(hookSource, /\.slice\(startIndex,\s*endIndex\)/);
});

test("purchase return form selects a received purchase and exact product line", () => {
  assert.match(pageSource, /name:\s*["']purchaseId["'][\s\S]*label:\s*["']Received Purchase["']/);
  assert.match(pageSource, /name:\s*["']purchaseItemId["'][\s\S]*label:\s*["']Purchase Product Line["']/);
  assert.match(pageSource, /options\.purchases/);
  assert.match(dynamicFormSource, /typeof field\.options === "function"/);
  assert.doesNotMatch(pageSource, /PurchaseReturnData/);
});

test("frontend exposes atomic completion, idempotency and refreshed returnable options", () => {
  assert.match(pageSource, /Complete & Reconcile/);
  assert.match(pageSource, /Idempotency Request ID/);
  assert.match(pageSource, /Supplier Refund Method/);
  assert.match(serviceSource, /returns\/\$\{id\}\/complete/);
  assert.match(hookSource, /requestId/);
  assert.match(hookSource, /loadOptions\(\{ silent: true \}\)/);
});
