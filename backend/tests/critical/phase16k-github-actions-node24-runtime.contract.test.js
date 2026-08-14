"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../../..");
const WORKFLOW_DIR = path.join(ROOT, ".github/workflows");
const workflowFiles = fs.readdirSync(WORKFLOW_DIR).filter((name) => name.endsWith(".yml")).sort();
const workflows = workflowFiles.map((name) => ({
  name,
  text: fs.readFileSync(path.join(WORKFLOW_DIR, name), "utf8"),
}));
const all = workflows.map(({ text }) => text).join("\n");
const phase = fs.readFileSync(path.join(ROOT, "PHASE_16K_GITHUB_ACTIONS_NODE24_RUNTIME_MODERNIZATION.md"), "utf8");

test("Phase 16K removes deprecated v4 checkout and setup-node actions", () => {
  assert.doesNotMatch(all, /actions\/checkout@v4/);
  assert.doesNotMatch(all, /actions\/setup-node@v4/);
  assert.match(all, /actions\/checkout@v6/);
  assert.match(all, /actions\/setup-node@v6/);
});

test("all checkout steps use the Node 24-capable major and drop persisted credentials", () => {
  const checkoutUses = all.match(/uses:\s*actions\/checkout@v6/g) || [];
  const hardened = all.match(/persist-credentials:\s*false/g) || [];
  assert.ok(checkoutUses.length >= 8, `expected checkout in repository workflows, found ${checkoutUses.length}`);
  assert.equal(hardened.length, checkoutUses.length);
});

test("Playwright artifact uploads use the Node 24-capable upload-artifact major", () => {
  assert.doesNotMatch(all, /actions\/upload-artifact@v4/);
  assert.match(all, /actions\/upload-artifact@v6/);
});

test("project jobs remain pinned to Node.js 22", () => {
  const nodeVersions = [...all.matchAll(/node-version:\s*["']?(\d+)["']?/g)].map((match) => match[1]);
  assert.ok(nodeVersions.length >= 8);
  assert.deepEqual([...new Set(nodeVersions)], ["22"]);
});

test("dependency-free endpoint monitoring disables setup-node automatic package-manager cache", () => {
  const monitor = fs.readFileSync(path.join(WORKFLOW_DIR, "production-monitor.yml"), "utf8");
  const healthJob = monitor.split(/\n  recovery-readiness:/)[0];
  assert.match(healthJob, /actions\/setup-node@v6/);
  assert.match(healthJob, /package-manager-cache:\s*false/);
  assert.doesNotMatch(healthJob, /run:\s*npm ci/);
});

test("free-plan production cadences are unchanged by runtime modernization", () => {
  const read = (name) => fs.readFileSync(path.join(WORKFLOW_DIR, name), "utf8");
  assert.match(read("production-backup.yml"), /cron:\s*["']7 2 \* \* \*["']/);
  assert.match(read("production-subscription-reconcile.yml"), /cron:\s*["']27 2 \* \* \*["']/);
  assert.match(read("production-payment-reminders.yml"), /cron:\s*["']47 2 \* \* \*["']/);
  assert.match(read("production-monitor.yml"), /cron:\s*["']17 3,9,15,21 \* \* \*["']/);
});

test("Phase 16K documents the distinction between action runtime and project runtime", () => {
  assert.match(phase, /action implementation runtime and the project's Node\.js runtime are separate/i);
  assert.match(phase, /Node\.js 22/i);
  assert.match(phase, /persist-credentials:\s*false/i);
  assert.match(phase, /does not.*business-data mutation/is);
});
