"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const appSource = fs.readFileSync(
  path.join(projectRoot, "src/App.jsx"),
  "utf8"
);
const pageSource = fs.readFileSync(
  path.join(projectRoot, "src/pages/purchase/PurchasesReturn.jsx"),
  "utf8"
);
const hookSource = fs.readFileSync(
  path.join(
    projectRoot,
    "src/pages/purchase/logic/usePurchasesReturn.js"
  ),
  "utf8"
);

test("purchase return route uses the connected page and real API hook", () => {
  assert.match(
    appSource,
    /import\(["']\.\/pages\/purchase\/PurchasesReturn["']\)/
  );
  assert.match(
    pageSource,
    /usePurchasesReturn\s+from\s+["']\.\/logic\/usePurchasesReturn["']/
  );
  assert.match(hookSource, /\bgetPurchaseReturns\b/);
  assert.match(hookSource, /\bgetPurchaseOptions\b/);
  assert.match(hookSource, /\bcreatePurchaseReturn\b/);
  assert.match(hookSource, /\bupdatePurchaseReturn\b/);
  assert.match(hookSource, /\bdeletePurchaseReturn\b/);
});

test("purchase return hook uses server pagination instead of loading 500 rows", () => {
  assert.match(hookSource, /getPurchaseReturns\(\{/);
  assert.match(hookSource, /\bpage,/);
  assert.match(hookSource, /\blimit:\s*rowsPerPage/);
  assert.match(hookSource, /const\s+paginatedRows\s*=\s*rows/);
  assert.doesNotMatch(hookSource, /limit:\s*500/);
  assert.doesNotMatch(hookSource, /\.slice\(startIndex,\s*endIndex\)/);
});

test("purchase return form selects purchase orders from company API options", () => {
  assert.match(
    pageSource,
    /name:\s*["']purchaseOrderCode["'][\s\S]*type:\s*["']select["']/
  );
  assert.match(
    pageSource,
    /options\.purchaseOrders\.map/
  );
  assert.doesNotMatch(pageSource, /PurchaseReturnData/);
});
