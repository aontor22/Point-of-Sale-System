"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

const monitor = read(".github/workflows/production-monitor.yml");
const backup = read(".github/workflows/production-backup.yml");
const subscriptions = read(".github/workflows/production-subscription-reconcile.yml");
const reminders = read(".github/workflows/production-payment-reminders.yml");
const ci = read(".github/workflows/ci.yml");
const uat = read(".github/workflows/e2e-uat.yml");
const postDeploy = read(".github/workflows/post-deploy-verify.yml");
const phase = read("PHASE_16J_GITHUB_FREE_ACTIONS_OPTIMIZATION.md");


test("Phase 16J caps recurring production schedules for free-plan mode", () => {
  assert.match(backup, /cron:\s*["']7 2 \* \* \*["']/);
  assert.match(subscriptions, /cron:\s*["']27 2 \* \* \*["']/);
  assert.match(reminders, /cron:\s*["']47 2 \* \* \*["']/);
  assert.match(monitor, /cron:\s*["']17 3,9,15,21 \* \* \*["']/);

  assert.doesNotMatch(backup, /cron:\s*["']\d+ \* \* \* \*["']/);
  assert.doesNotMatch(subscriptions, /cron:\s*["']\d+ \* \* \* \*["']/);
  assert.doesNotMatch(monitor, /cron:\s*["']\d+ \* \* \* \*["']/);
});

test("health monitoring avoids dependency installation on scheduled endpoint checks", () => {
  const healthJob = monitor.split(/\n  recovery-readiness:/)[0];
  assert.match(healthJob, /npm run verify:production-health/);
  assert.doesNotMatch(healthJob, /Install locked frontend dependencies/);
  assert.doesNotMatch(healthJob, /run:\s*npm ci/);
  assert.match(monitor, /github\.event_name == 'workflow_dispatch' && inputs\.run_recovery_check/);
});

test("backup keeps daily calendar-day guarantee and still verifies stored data", () => {
  assert.match(backup, /npm run backup:recovery:verify/);
  assert.match(backup, /npm run backup:recovery:check -- --require-ready/);
  assert.match(backup, /workflow_dispatch:/);
  assert.match(backup, /force_backup:/);
  assert.match(backup, /one Daily backup per UTC calendar day/i);
  assert.match(phase, /one successful scheduled backup per UTC calendar day/i);
});

test("event-driven CI keeps cancellation without workflow-level path skipping", () => {
  assert.match(ci, /cancel-in-progress:\s*true/);
  assert.doesNotMatch(ci, /paths-ignore:/);
});

test("manual Playwright artifact retention is reduced", () => {
  assert.match(uat, /retention-days:\s*3/);
  assert.match(postDeploy, /retention-days:\s*3/);
  assert.doesNotMatch(uat, /retention-days:\s*14/);
  assert.doesNotMatch(postDeploy, /retention-days:\s*14/);
});

test("free-plan documentation records trade-offs and billing hard-stop guidance", () => {
  assert.match(phase, /seven recurring workflow starts per day/i);
  assert.match(phase, /cannot receive true hourly automatic backups/i);
  assert.match(phase, /stop usage when the budget limit is reached/i);
  assert.match(phase, /does not.*auto-charge/is);
});
