"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const appSource = fs.readFileSync(path.join(projectRoot, "frontend/src/App.jsx"), "utf8");
const pageSource = fs.readFileSync(
  path.join(projectRoot, "frontend/src/pages/stock/StockAdjustment.jsx"),
  "utf8"
);
const hookSource = fs.readFileSync(
  path.join(projectRoot, "frontend/src/pages/stock/logic/useStockAdjustment.js"),
  "utf8"
);
const serviceSource = fs.readFileSync(
  path.join(projectRoot, "frontend/src/services/stockService.js"),
  "utf8"
);

test("App route remains connected to the real stock adjustment page", () => {
  assert.match(
    appSource,
    /import\(["']\.\/pages\/stock\/StockAdjustment["']\)/
  );
  assert.match(pageSource, /useStockAdjustment\(\)/);
});

test("stock adjustment hook uses real APIs and server pagination", () => {
  assert.match(hookSource, /\bgetStockAdjustmentOptions\b/);
  assert.match(hookSource, /\bgetStockAdjustments\b/);
  assert.match(hookSource, /\bcreateStockAdjustment\b/);
  assert.match(hookSource, /\bupdateStockAdjustment\b/);
  assert.match(hookSource, /\bdeleteStockAdjustment\b/);
  assert.match(hookSource, /\blimit:\s*rowsPerPage/);
  assert.doesNotMatch(hookSource, /limit:\s*500/);
  assert.doesNotMatch(hookSource, /console\.log\("Files selected for stock adjustment import/);
});

test("stock service exposes the company-scoped adjustment options endpoint", () => {
  assert.match(
    serviceSource,
    /api\.get\(["']\/stock\/adjustments\/options["']\)/
  );
});

test("stock adjustment UI communicates safe reversal semantics", () => {
  assert.match(pageSource, /Reverse & Delete/);
  assert.match(pageSource, /original stock effect will be reversed/i);
  assert.match(pageSource, /server|Rows per page|pagination/i);
});
