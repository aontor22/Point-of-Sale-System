"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const backendRoot = path.join(projectRoot, "backend");

const read = (relativePath) =>
  fs.readFileSync(path.join(projectRoot, relativePath), "utf8");

const routeSource = fs.readFileSync(
  path.join(backendRoot, "src/modules/stock/stock.routes.js"),
  "utf8"
);
const controllerSource = fs.readFileSync(
  path.join(backendRoot, "src/modules/stock/stock.controller.js"),
  "utf8"
);
const serviceSource = read("src/services/stockService.js");
const manageHookSource = read(
  "src/pages/stock/logic/useManageStock.js"
);
const valuationHookSource = read(
  "src/pages/stock/logic/useStockValuation.js"
);

test("Manage Stock mutations use authenticated product permissions", () => {
  assert.match(
    routeSource,
    /router\.post\("\/manage",\s*auth,\s*permission\("products\.create"\),\s*createManageStock\)/
  );
  assert.match(
    routeSource,
    /router\.put\("\/manage\/:id",\s*auth,\s*permission\("products\.update"\),\s*updateManageStock\)/
  );
  assert.match(
    routeSource,
    /router\.delete\("\/manage\/:id",\s*auth,\s*permission\("products\.delete"\),\s*deleteManageStock\)/
  );
});

test("Stock Valuation mutations use authenticated product permissions", () => {
  assert.match(
    routeSource,
    /router\.post\("\/valuation",\s*auth,\s*permission\("products\.create"\),\s*createStockValuation\)/
  );
  assert.match(
    routeSource,
    /router\.put\("\/valuation\/:id",\s*auth,\s*permission\("products\.update"\),\s*updateStockValuation\)/
  );
  assert.match(
    routeSource,
    /router\.delete\("\/valuation\/:id",\s*auth,\s*permission\("products\.delete"\),\s*deleteStockValuation\)/
  );
});

test("stock mutation controllers reuse the company-scoped Product CRUD", () => {
  assert.match(
    controllerSource,
    /createProduct:\s*createStockProduct/
  );
  assert.match(controllerSource, /createManageStock\s*=\s*createStockProduct/);
  assert.match(
    controllerSource,
    /createStockValuation\s*=\s*createStockProduct/
  );
  assert.match(controllerSource, /updateManageStock\s*=\s*updateStockProduct/);
  assert.match(
    controllerSource,
    /deleteStockValuation\s*=\s*deleteStockProduct/
  );
});

test("both stock pages call real CRUD and validated spreadsheet import APIs", () => {
  assert.match(serviceSource, /api\.post\("\/stock\/manage",\s*payload\)/);
  assert.match(serviceSource, /api\.put\(`\/stock\/manage\/\$\{id\}`,\s*payload\)/);
  assert.match(serviceSource, /api\.delete\(`\/stock\/manage\/\$\{id\}`\)/);
  assert.match(serviceSource, /api\.post\("\/stock\/valuation",\s*payload\)/);
  assert.match(
    serviceSource,
    /api\.put\(`\/stock\/valuation\/\$\{id\}`,\s*payload\)/
  );
  assert.match(serviceSource, /api\.delete\(`\/stock\/valuation\/\$\{id\}`\)/);
  assert.match(serviceSource, /api\.post\("\/products\/import",\s*formData/);

  for (const source of [manageHookSource, valuationHookSource]) {
    assert.match(source, /formData\.append\("file",\s*files\[0\]\)/);
    assert.ok(
      source.includes("const allowedExt = /\\.(csv|xls|xlsx)$/i;"),
      "Spreadsheet import must allow only CSV, XLS, and XLSX"
    );
    assert.doesNotMatch(source, /File selected successfully/);
  }

  assert.match(manageHookSource, /\bcreateManageStock\(/);
  assert.match(manageHookSource, /\bupdateManageStock\(/);
  assert.match(manageHookSource, /\bdeleteManageStock\(/);
  assert.match(valuationHookSource, /\bcreateStockValuation\(/);
  assert.match(valuationHookSource, /\bupdateStockValuation\(/);
  assert.match(valuationHookSource, /\bdeleteStockValuation\(/);
});
