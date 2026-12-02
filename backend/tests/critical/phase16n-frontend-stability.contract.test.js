const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '../../..');
const read = (relativePath) => fs.readFileSync(path.join(root, relativePath), 'utf8');

test('Phase 16N config recognizes intentional stable co-exports without disabling Fast Refresh linting', () => {
  const eslint = read('eslint.config.js');

  assert.match(eslint, /"react-refresh\/only-export-components":\s*\[/);
  assert.match(eslint, /allowConstantExport:\s*true/);
  assert.match(eslint, /allowExportNames:\s*\[/);
  for (const exportName of [
    'appToast',
    'badgeVariants',
    'buttonVariants',
    'DEFAULT_ANALYTICS_FILTERS',
    'buildAnalyticsParams',
    'POS_CATEGORIES',
    'useCart',
    'useCurrency',
    'PRODUCT_VIEW_FIELDS',
    'STOCK_TRANSFER_FORM_FIELDS',
  ]) {
    assert.ok(eslint.includes(`"${exportName}"`), `missing Fast Refresh allow-list entry for ${exportName}`);
  }

  assert.doesNotMatch(eslint, /"react-refresh\/only-export-components":\s*"off"/);
});

test('scanner effects use stable callbacks and refs instead of stale callback closures', () => {
  const modal = read('frontend/src/components/ui/pos/PosScannerModal.jsx');
  const remote = read('frontend/src/pages/sales/RemoteScanner.jsx');

  assert.match(modal, /const handleDecodedText = useCallback/);
  assert.match(modal, /onScanSuccessRef\.current\?\.\(lastScan\.code\)/);
  assert.match(modal, /\[handleDecodedText, isHidden, mode, open, scannerId, stopScanner\]/);
  assert.match(remote, /const sendScan = useCallback/);
  assert.match(remote, /\[scannerId, sendScan, sessionId, stopScanner, token\]/);
});

test('query loaders used by effects are dependency-safe callbacks', () => {
  const expectations = [
    ['frontend/src/pages/hrm/Attendance.jsx', 'const loadAttendance = useCallback', '[loadAttendance, invalidateAttendanceRequest]'],
    ['frontend/src/pages/hrm/Employee.jsx', 'const loadEmployees = useCallback', '[loadEmployees]'],
    ['frontend/src/pages/inventory/logic/useLowStockPage.js', 'const loadLowStockProducts = useCallback', '[loadLowStockProducts, refreshKey]'],
    ['frontend/src/pages/profile/Profile.jsx', 'const loadProfile = useCallback', '[loadProfile]'],
    ['frontend/src/pages/settings/AuditLog.jsx', 'const loadLogs = useCallback', '[loadLogs]'],
    ['frontend/src/pages/stock/StockBatches.jsx', 'const loadBatches = useCallback', '[loadBatches]'],
    ['frontend/src/pages/stock/logic/useStockAlertSetting.js', 'const loadSettings = useCallback', '[loadSettings]'],
    ['frontend/src/pages/userManagement/RolesPermission.jsx', 'const loadData = useCallback', '[loadData]'],
  ];

  for (const [file, callbackMarker, dependencyMarker] of expectations) {
    const source = read(file);
    assert.ok(source.includes(callbackMarker), `${file} is missing ${callbackMarker}`);
    assert.ok(source.includes(dependencyMarker), `${file} is missing ${dependencyMarker}`);
  }
});

test('known warning-only dead code and stale lint suppressions are removed', () => {
  const productsLogic = read('frontend/src/pages/inventory/logic/useProductsPage.js');
  const messages = read('frontend/src/pages/topbar/Messages.jsx');
  const hrm = read('frontend/src/pages/hrm/HrmTablePage.jsx');
  const reportCard = read('frontend/src/components/ui/ReportCard.jsx');
  const statsGrid = read('frontend/src/components/ui/StatsGrid.jsx');
  const salesCat = read('frontend/src/components/ui/SalesCat.jsx');

  assert.doesNotMatch(productsLogic, /Catalog\/settings hydration[\s\S]{0,120}eslint-disable-next-line/);
  assert.doesNotMatch(messages, /loadRecipientSuggestions\(\);\s*\/\/ eslint-disable-next-line react-hooks\/exhaustive-deps/);
  assert.doesNotMatch(hrm, /const \[saving, setSaving\]/);
  assert.doesNotMatch(reportCard, /const badgeClass/);
  assert.doesNotMatch(statsGrid, /const formatNumber/);
  assert.match(salesCat, /setEndDate\(end\)/);
});
