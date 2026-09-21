"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const backendRoot = path.resolve(__dirname, "../..");
const projectRoot = path.resolve(backendRoot, "..");

const read = (relativePath) =>
  fs.readFileSync(path.join(projectRoot, relativePath), "utf8");

test("report export route requires reports.export permission", () => {
  const source = read("backend/src/modules/report/report.routes.js");
  assert.match(
    source,
    /router\.get\([\s\S]*["']\/:reportKey\/export["'][\s\S]*permission\(["']reports\.export["']\)[\s\S]*exportReport/
  );
});

test("report export supports all report types and three file formats", () => {
  const source = read("backend/src/modules/report/report.export.js");
  for (const reportKey of [
    "sales",
    "purchases",
    "inventory",
    "invoices",
    "suppliers",
    "customers",
    "products",
    "expenses",
    "incomes",
    "taxes",
    "profit-loss",
    "annual",
  ]) {
    assert.match(source, new RegExp(`["']?${reportKey.replace("-", "\\-")}["']?\\s*:`));
  }
  assert.match(source, /\["csv", "xlsx", "pdf"\]/);
  assert.match(source, /MAX_EXPORT_ROWS\s*=\s*10_000/);
});

test("report page sends active filters and exposes PDF XLSX CSV buttons", () => {
  const page = read("frontend/src/pages/reports/ReportsTablePage.jsx");
  const buttons = read("frontend/src/components/ui/ExportButtonSale.jsx");
  const service = read("frontend/src/services/reportService.js");

  assert.match(page, /downloadReportExport\(config\.reportKey, format, filters\)/);
  assert.match(page, /onExportPdf=\{\(\) => handleExport\("pdf"\)\}/);
  assert.match(page, /onExportXls=\{\(\) => handleExport\("xlsx"\)\}/);
  assert.match(page, /onExportCsv=\{\(\) => handleExport\("csv"\)\}/);
  assert.match(buttons, /canUiAction\("export"\)/);
  assert.match(service, /responseType:\s*"blob"/);
  assert.match(service, /\/reports\/\$\{reportKey\}\/export/);
});
