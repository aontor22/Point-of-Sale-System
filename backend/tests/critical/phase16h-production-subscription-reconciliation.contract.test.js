"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

const workflow = read(".github/workflows/production-subscription-reconcile.yml");
const phase = read("docs/operations/PRODUCTION_OPERATIONS.md");
const checklist = read("docs/operations/GO_LIVE_CHECKLIST.md");
const readme = read("README.md");
const backendPackage = JSON.parse(read("backend/package.json"));
const runner = read("backend/scripts/reconcile-subscriptions.js");
const lifecycle = read("backend/src/utils/subscriptionLifecycle.js");

test("Phase 16H schedules non-overlapping subscription reconciliation and supports manual runs", () => {
  assert.match(workflow, /cron:\s*["']27 2 \* \* \*["']/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /group:\s*pos-production-subscription-reconciliation/);
  assert.match(workflow, /cancel-in-progress:\s*false/);
  assert.match(workflow, /environment:\s*production-subscriptions/);
});

test("production subscription workflow sources only the required database credential from secrets", () => {
  assert.ok(workflow.includes("DATABASE_URL: ${{ secrets.DATABASE_URL }}"));
  assert.doesNotMatch(workflow, /CLOUDINARY_API_SECRET|JWT_SECRET|VITE_|PRODUCTION_FRONTEND_URL/);
  assert.doesNotMatch(workflow, /printenv|env\s*\|/);
  assert.doesNotMatch(workflow, /echo\s+[^\n]*\$\{DATABASE_URL/);
});

test("manual production subscription reconciliation is guarded to the repository default branch", () => {
  assert.match(workflow, /DEFAULT_BRANCH:\s*\$\{\{ github\.event\.repository\.default_branch \}\}/);
  assert.match(workflow, /GITHUB_REF_NAME/);
  assert.match(workflow, /may run only from the default branch/);
  assert.match(phase, /refuses to run from a non-default branch/i);
});

test("workflow installs locked backend dependencies generates Prisma and runs the existing scheduler command", () => {
  assert.match(workflow, /working-directory:\s*backend\s*\n\s*run:\s*npm ci/);
  assert.match(workflow, /npm run prisma:generate/);
  assert.match(workflow, /npm run subscriptions:reconcile/);
  assert.equal(backendPackage.scripts["subscriptions:reconcile"], "node scripts/reconcile-subscriptions.js");
  assert.match(runner, /reconcileSubscriptionLifecycle/);
});

test("Phase 16H keeps the existing no-fake-paid-renewal subscription behavior", () => {
  assert.match(lifecycle, /'Renewal Due'/);
  assert.match(lifecycle, /'Pending'/);
  assert.doesNotMatch(lifecycle, /INSERT[^;]+subscriptionStatus[^;]+['"]Paid['"]/is);
  assert.match(phase, /does \*\*not\*\* charge a card/i);
  assert.match(phase, /mark an unpaid renewal as paid/i);
});

test("production subscription workflow cannot deploy migrate backup restore or run browser UAT", () => {
  assert.match(workflow, /permissions:\s*\n\s*contents:\s*read/);
  assert.doesNotMatch(workflow, /prisma migrate|safe:deploy|vercel\s+deploy|render\s+deploy|kubectl|docker push/i);
  assert.doesNotMatch(workflow, /run:\s*[^\n]*(backup:scheduled|backup:recovery|restore|playwright|E2E_MUTATIONS)/i);
});

test("go-live and README documentation expose the GitHub subscription scheduler and single-scheduler rule", () => {
  assert.match(checklist, /POS Production Subscription Reconciliation/);
  assert.match(checklist, /production-subscriptions/);
  assert.match(checklist, /DATABASE_URL/);
  assert.match(readme, /POS Production Subscription Reconciliation/);
  assert.match(readme, /production-subscriptions/);
  assert.match(phase, /only one automatic scheduler/i);
});
