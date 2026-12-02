"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

const workflow = read(".github/workflows/production-monitor.yml");
const phase = read("docs/operations/PRODUCTION_OPERATIONS.md");
const monitoring = read("docs/operations/PRODUCTION_OPERATIONS.md");
const checklist = read("docs/operations/GO_LIVE_CHECKLIST.md");
const rootPackage = JSON.parse(read("package.json"));

test("Phase 16F schedules free-plan health monitoring and manual recovery checks", () => {
  assert.match(workflow, /cron:\s*["']17 3,9,15,21 \* \* \*["']/);
  assert.doesNotMatch(workflow, /cron:\s*["']37 2 \* \* \*["']/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /environment:\s*production-monitoring/);
  assert.match(workflow, /group:\s*pos-production-operations-monitor/);
});

test("production endpoint monitor reuses the Phase 16E HTTPS health verifier", () => {
  assert.equal(
    rootPackage.scripts["verify:production-health"],
    "node scripts/post-deploy-check.mjs"
  );
  assert.match(workflow, /npm run verify:production-health/);
  assert.doesNotMatch(workflow, /Install locked frontend dependencies/);
  assert.match(workflow, /PRODUCTION_FRONTEND_URL/);
  assert.match(workflow, /PRODUCTION_BACKEND_URL/);
});

test("manual recovery monitoring is readiness-only and does not verify or mutate stored backups", () => {
  assert.match(workflow, /backup:recovery:check -- --require-ready/);
  assert.doesNotMatch(workflow, /backup:recovery:verify/);
  assert.doesNotMatch(workflow, /--verify-latest/);
  assert.doesNotMatch(workflow, /backup:scheduled/);
  assert.doesNotMatch(workflow, /prisma migrate/);
});

test("monitor workflow has least-privilege permissions and no deployment commands", () => {
  assert.match(workflow, /permissions:\s*\n\s*contents:\s*read/);
  assert.doesNotMatch(workflow, /vercel\s+deploy/i);
  assert.doesNotMatch(workflow, /render\s+deploy/i);
  assert.doesNotMatch(workflow, /safe:deploy/);
  assert.doesNotMatch(workflow, /E2E_MUTATIONS/);
});

test("Phase 16F documents the dedicated non-interactive monitoring environment", () => {
  assert.match(phase, /production-monitoring/);
  assert.match(phase, /do not configure required reviewers/i);
  assert.match(phase, /PRODUCTION_FRONTEND_URL/);
  assert.match(phase, /PRODUCTION_BACKEND_URL/);
  assert.match(phase, /DATABASE_URL/);
  assert.match(phase, /read-only/i);
});

test("production health guide and go-live checklist reference ongoing operations monitoring", () => {
  assert.match(monitoring, /Phase 16F/i);
  assert.match(monitoring, /POS Production Operations Monitor/);
  assert.match(checklist, /POS Production Operations Monitor/);
  assert.match(checklist, /production-monitoring/);
});

test("Phase 16F docs explicitly prohibit automatic destructive remediation", () => {
  assert.match(phase, /does not deploy services/i);
  assert.match(phase, /Do not automate destructive remediation/i);
  assert.match(phase, /not an instruction to perform an automatic restore or deployment/i);
});
