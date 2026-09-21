const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const projectRoot = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(projectRoot, file), "utf8");

test("dashboard uses counts instead of loading complete lookup tables", () => {
  const source = read("backend/src/modules/dashboard/dashboard.controller.js");
  assert.match(source, /prisma\.supplier\.count\(/);
  assert.match(source, /prisma\.category\.count\(/);
  assert.match(source, /prisma\.product\.count\(/);
  assert.match(source, /take:\s*5/);
});

test("POS list reads have bounded payloads and timeouts", () => {
  const controller = read("backend/src/modules/pos/pos.controller.js");
  const service = read("frontend/src/services/posService.js");
  assert.match(controller, /Math\.min\(Math\.max\(Number\(limit\)/);
  assert.match(controller, /take:\s*safeLimit/);
  assert.match(service, /POS_READ_TIMEOUT_MS\s*=\s*15000/);
  assert.match(service, /signal:\s*options\.signal/);
});

test("POS product requests cancel when filters change", () => {
  const source = read("frontend/src/pages/sales/logic/usePosRegister.js");
  assert.match(source, /new AbortController\(\)/);
  assert.match(source, /controller\.abort\(\)/);
  assert.match(source, /ERR_CANCELED/);
});

test("topbar polling pauses while the page is hidden", () => {
  const source = read("frontend/src/components/ui/header.jsx");
  assert.match(source, /document\.visibilityState\s*===\s*"visible"/);
  assert.match(source, /visibilitychange/);
  assert.match(source, /60000/);
});
