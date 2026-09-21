"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

const workflow = read(".github/workflows/production-payment-reminders.yml");
const phase = read("docs/operations/PRODUCTION_OPERATIONS.md");
const checklist = read("docs/operations/GO_LIVE_CHECKLIST.md");
const readme = read("README.md");
const backendPackage = JSON.parse(read("backend/package.json"));
const runner = read("backend/scripts/run-payment-reminders.js");
const scheduler = read("backend/src/modules/sale/paymentReminder.scheduler.js");


test("Phase 16I schedules one daily reminder pass and supports manual runs", () => {
  assert.match(workflow, /cron:\s*["']47 2 \* \* \*["']/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /group:\s*pos-production-payment-reminders/);
  assert.match(workflow, /cancel-in-progress:\s*false/);
  assert.match(workflow, /environment:\s*production-payment-reminders/);
});

test("production payment reminder workflow sources only the database credential from secrets", () => {
  assert.ok(workflow.includes("DATABASE_URL: ${{ secrets.DATABASE_URL }}"));
  assert.doesNotMatch(workflow, /CLOUDINARY_API_SECRET|JWT_SECRET|VITE_|PRODUCTION_FRONTEND_URL/);
  assert.doesNotMatch(workflow, /printenv|env\s*\|/);
  assert.doesNotMatch(workflow, /echo\s+[^\n]*\$\{DATABASE_URL/);
});

test("manual production payment reminders are guarded to the repository default branch", () => {
  assert.match(workflow, /DEFAULT_BRANCH:\s*\$\{\{ github\.event\.repository\.default_branch \}\}/);
  assert.match(workflow, /GITHUB_REF_NAME/);
  assert.match(workflow, /may run only from the default branch/);
  assert.match(phase, /refuses to run from a non-default branch/i);
});

test("workflow installs locked backend dependencies generates Prisma and runs the existing reminder command", () => {
  assert.match(workflow, /working-directory:\s*backend\s*\n\s*run:\s*npm ci/);
  assert.match(workflow, /npm run prisma:generate/);
  assert.match(workflow, /npm run payments:remind -- --max-companies=100/);
  assert.equal(backendPackage.scripts["payments:remind"], "node scripts/run-payment-reminders.js");
  assert.match(runner, /runPaymentReminders/);
});

test("Phase 16I preserves existing reminder policy and 24-hour in-app dedupe", () => {
  assert.match(scheduler, /autoPaymentReminder/);
  assert.match(scheduler, /dueAmount:\s*\{\s*gt:\s*0\s*\}/);
  assert.match(scheduler, /dueDate:\s*\{\s*lt:\s*now\s*\}/);
  assert.match(scheduler, /dedupeMinutes:\s*1_440/);
  assert.match(scheduler, /sendCompanyEmail/);
  assert.match(phase, /once per day/i);
  assert.match(phase, /avoids hourly email repetition/i);
});

test("payment reminder automation cannot collect payments deploy migrate backup restore or run browser UAT", () => {
  assert.match(workflow, /permissions:\s*\n\s*contents:\s*read/);
  assert.doesNotMatch(workflow, /prisma migrate|safe:deploy|vercel\s+deploy|render\s+deploy|kubectl|docker push/i);
  assert.doesNotMatch(workflow, /run:\s*[^\n]*(backup:scheduled|backup:recovery|restore|playwright|E2E_MUTATIONS)/i);
  assert.match(phase, /does \*\*not\*\* collect money/i);
  assert.match(phase, /mark an invoice paid/i);
});

test("go-live and README documentation expose the payment reminder scheduler and single-scheduler rule", () => {
  assert.match(checklist, /POS Production Payment Reminders/);
  assert.match(checklist, /production-payment-reminders/);
  assert.match(checklist, /DATABASE_URL/);
  assert.match(readme, /POS Production Payment Reminders/);
  assert.match(readme, /production-payment-reminders/);
  assert.match(phase, /only one automatic production reminder scheduler/i);
});
