const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("printed barcode and QR payloads remain directly matchable by POS", () => {
  const source = read("frontend/src/components/view/PrintBarcodeQRView.jsx");

  assert.match(source, /return getProductScanValue\(product\);/);
  assert.match(source, /const generateQrValue = \(product\) => getProductScanValue\(product\);/);
  assert.match(source, /size=\{160\}/);
  assert.match(source, /level="M"/);
  assert.match(source, /getBarcodeRenderFormat\(product\)/);
  assert.doesNotMatch(source, /JSON\.stringify\(\{\s*id: product\.id/);
  assert.doesNotMatch(source, /return prefix \? `\$\{prefix\}-\$\{raw\}` : raw/);
});

test("POS matching accepts legacy prefixed and JSON labels without fuzzy first-result fallback", () => {
  const source = read("frontend/src/pages/sales/logic/usePosRegister.js");

  assert.match(source, /LEGACY_SCAN_PREFIXES/);
  assert.match(source, /legacyPrefixed\[2\]/);
  assert.match(source, /pushCandidate\(parsed\.itemCode\)/);
  assert.doesNotMatch(source, /pickScannedProduct\(scannedProducts, code\) \|\| scannedProducts\[0\]/);
});

test("phone scanner uses a QR-friendly ROI and reports plan rejection accurately", () => {
  const source = read("frontend/src/pages/sales/RemoteScanner.jsx");

  assert.match(source, /width: Math\.max\(180, size\)/);
  assert.match(source, /height: Math\.max\(180, size\)/);
  assert.match(source, /PLAN_FEATURE_UNAVAILABLE/);
  assert.match(source, /Code detected, but POS rejected it/);
});

test("scanner session creation and polling enforce the same POS entitlement as public scan submission", () => {
  const source = read("backend/src/modules/pos/pos.controller.js");
  const checks = source.match(/isFeatureAllowed\(subscription, "pos"\)/g) || [];

  assert.ok(checks.length >= 3, "create, get and submit scanner flows must all enforce POS entitlement");
  assert.match(source, /const createPosScanSession[\s\S]*?PLAN_FEATURE_UNAVAILABLE/);
  assert.match(source, /const getPosScanSession[\s\S]*?PLAN_FEATURE_UNAVAILABLE/);
  assert.match(source, /const submitPosRemoteScan[\s\S]*?PLAN_FEATURE_UNAVAILABLE/);

  const cameraChecks = source.match(/Camera scanner is disabled in mobile settings/g) || [];
  assert.ok(cameraChecks.length >= 3, "create, get and submit flows must all enforce the camera-scanner setting");
});
