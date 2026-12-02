"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const appSource = fs.readFileSync(path.join(projectRoot, "frontend/src/App.jsx"), "utf8");
const pageSource = fs.readFileSync(
  path.join(projectRoot, "frontend/src/pages/purchase/Purchases.jsx"),
  "utf8"
);
const hookSource = fs.readFileSync(
  path.join(projectRoot, "frontend/src/pages/purchase/logic/usePurchases.js"),
  "utf8"
);

test("main purchases route uses the connected purchase hook", () => {
  assert.match(
    appSource,
    /import\(["']\.\/pages\/purchase\/Purchases["']\)/
  );
  assert.match(pageSource, /from\s+["']\.\/logic\/usePurchases["']/);
  assert.match(hookSource, /from\s+["']@\/services\/purchaseService["']/);
});

test("purchases use server-side pagination instead of loading 500 records", () => {
  assert.match(hookSource, /getPurchases\(\{/);
  assert.match(hookSource, /\bpage,/);
  assert.match(hookSource, /\blimit:\s*rowsPerPage/);
  assert.match(hookSource, /data\?\.pagination/);
  assert.doesNotMatch(hookSource, /limit:\s*500/);
  assert.doesNotMatch(hookSource, /filtered\.slice\(/);
});

test("purchase search is debounced and stale responses are ignored", () => {
  assert.match(hookSource, /setDebouncedSearch/);
  assert.match(hookSource, /requestSequence/);
  assert.match(hookSource, /requestId\s*!==\s*requestSequence\.current/);
});

test("purchase create, update and delete remain connected to real APIs", () => {
  assert.match(hookSource, /\bcreatePurchase\(/);
  assert.match(hookSource, /\bupdatePurchase\(/);
  assert.match(hookSource, /\bdeletePurchase\(/);
  assert.doesNotMatch(hookSource, /TODO:\s*replace with real API/i);
  assert.doesNotMatch(hookSource, /PurchaseReturnData/);
});
