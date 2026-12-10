import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('app shell flex item and content can shrink within the viewport', () => {
  const app = read('frontend/src/App.jsx');
  assert.match(app, /className="flex-1 flex flex-col min-h-0 min-w-0"/);
  assert.match(app, /<main className="flex-1 min-w-0 overflow-y-auto no-scrollbar relative z-0"/);
});

test('POS 1 stacks at smaller widths and preserves the desktop order panel', () => {
  const pos = read('frontend/src/pages/sales/POS1.jsx');
  assert.match(pos, /flex flex-col items-stretch gap-4 lg:flex-row lg:items-start/);
  assert.match(pos, /w-full min-w-0 shrink-0 lg:w-\[340px\] xl:w-\[360px\]/);
  assert.match(pos, /flex flex-wrap gap-2 rounded-md border/);
  assert.match(pos, /<PosOrderSidebar/);
  assert.match(pos, /submitOrder=\{submitOrder\}/);
});

test('wide data stays in local scrollers and phone filters wrap', () => {
  const recent = read('frontend/src/components/ui/RecentTransactionsCard.jsx');
  const products = read('frontend/src/pages/inventory/Product.jsx');
  const companies = read('frontend/src/pages/superadmin/Companies.jsx');
  const finance = read('frontend/src/pages/finance&accounts/FinanceOperations.jsx');
  assert.match(recent, /min-w-0 overflow-x-auto" tabIndex=\{0\}/);
  assert.match(recent, /min-w-\[480px\]/);
  assert.match(products, /flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:min-w-\[260px\]/);
  assert.match(companies, /flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:min-w-\[260px\]/);
  assert.match(finance, /grid grid-cols-1 gap-5 xl:grid-cols-2/);
});
