import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../../' + p, import.meta.url), 'utf8');

test('app shell has one real main landmark and every flex level can shrink', () => {
  const app = read('frontend/src/App.jsx');
  const sidebar = read('frontend/src/components/view/SidebarView.jsx');
  assert.match(app, /className="h-screen w-full min-w-0/);
  assert.match(app, /className="flex h-full w-full min-w-0 overflow-hidden"/);
  assert.match(app, /className="flex min-h-0 min-w-0 max-w-full flex-1 flex-col"/);
  assert.match(app, /data-testid="app-main-content"/);
  assert.match(app, /className="relative z-0 min-h-0 min-w-0 w-full max-w-full flex-1 overflow-y-auto no-scrollbar"/);
  assert.doesNotMatch(sidebar, /<main className="App">/);
});

test('POS 1 stacks at smaller widths and preserves the desktop order panel', () => {
  const pos = read('frontend/src/pages/sales/POS1.jsx');
  assert.match(pos, /w-full min-w-0 max-w-full space-y-6/);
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

test('POS 2 checkout grid can shrink on phones while preserving wide-screen columns', () => {
  const pos = read('frontend/src/pages/sales/POS2.jsx');
  assert.match(pos, /min-h-screen w-full min-w-0 max-w-full space-y-5/);
  assert.match(pos, /grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-\[minmax\(0,1fr\)_360px\]/);
  assert.match(pos, /min-w-0 space-y-4/);
  assert.match(pos, /<Pos2CheckoutPanel/);
  assert.match(pos, /data-testid="pos2-order-type-controls" className="flex min-w-0 flex-wrap items-center gap-2"/);
  assert.match(pos, /lg:grid-cols-\[minmax\(0,1fr\)_minmax\(0,460px\)\]/);
  assert.match(pos, /min-w-0 basis-full flex-1 sm:min-w-\[260px\] sm:basis-auto/);
  assert.equal((pos.match(/<SelectTrigger className="h-10 min-w-0 max-w-full">/g) || []).length, 3);
});

test('POS 3 stacks its order panel on phones and keeps a fixed desktop panel only at wide breakpoints', () => {
  const pos = read('frontend/src/pages/sales/POS3.jsx');
  assert.match(pos, /flex min-w-0 flex-col items-stretch gap-4 xl:flex-row xl:items-start/);
  assert.match(pos, /w-full min-w-0 shrink-0 xl:w-\[340px\] 2xl:w-\[360px\]/);
  assert.match(pos, /w-full min-w-0 max-w-full space-y-6/);
  assert.match(pos, /<PosOrderSidebar/);
});
