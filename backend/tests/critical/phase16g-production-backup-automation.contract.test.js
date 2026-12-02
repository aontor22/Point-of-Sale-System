"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "../../..");
const read = (relativePath) => fs.readFileSync(path.join(ROOT, relativePath), "utf8");

const workflow = read(".github/workflows/production-backup.yml");
const phase = read("docs/operations/PRODUCTION_OPERATIONS.md");
const scheduling = read("docs/operations/BACKUP_SCHEDULING.md");
const checklist = read("docs/operations/GO_LIVE_CHECKLIST.md");
const phase16f = read("docs/operations/PRODUCTION_OPERATIONS.md");

test("Phase 16G schedules a non-overlapping production backup runner and supports manual force", () => {
  assert.match(workflow, /cron:\s*["']7 2 \* \* \*["']/);
  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /force_backup:/);
  assert.match(workflow, /default:\s*true/);
  assert.match(workflow, /group:\s*pos-production-backup/);
  assert.match(workflow, /cancel-in-progress:\s*false/);
  assert.match(workflow, /environment:\s*production-backup/);
});

test("production backup workflow consumes protected database and Cloudinary secrets", () => {
  for (const name of [
    "DATABASE_URL",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ]) {
    assert.ok(
      workflow.includes(name + ": ${{ secrets." + name + " }}"),
      `production backup should source ${name} from the matching environment secret`
    );
  }

  assert.match(workflow, /CLOUDINARY_FOLDER_PREFIX:\s*\$\{\{ vars\.CLOUDINARY_FOLDER_PREFIX \|\| 'zensoft-pos' \}\}/);
  assert.doesNotMatch(workflow, /printenv|env\s*\|/);
  assert.doesNotMatch(workflow, /echo\s+[^\n]*(DATABASE_URL|CLOUDINARY_API_SECRET)/);
});

test("daily free-plan runs guarantee Daily calendar-day backups while manual runs can force a fresh backup", () => {
  assert.match(workflow, /npm run backup:scheduled\s*--\s*--force/);
  assert.match(workflow, /npm run backup:scheduled(?:\s|$)/);
  assert.match(phase, /free-plan/i);
  assert.match(phase, /once per UTC calendar day/i);
  assert.match(phase, /cron jitter/i);
  assert.match(phase, /manual run defaults to/i);
});

test("every successful production backup cycle performs read-back verification and readiness enforcement", () => {
  assert.match(workflow, /npm run backup:recovery:verify/);
  assert.match(workflow, /npm run backup:recovery:check -- --require-ready/);
  assert.match(workflow, /Read back and verify latest stored backups/);
  assert.match(workflow, /Enforce recovery readiness/);
});

test("production backup workflow cannot deploy migrate restore or run browser mutation UAT", () => {
  assert.match(workflow, /permissions:\s*\n\s*contents:\s*read/);
  assert.doesNotMatch(workflow, /prisma migrate|safe:deploy|vercel\s+deploy|render\s+deploy|kubectl|docker push/i);
  assert.doesNotMatch(workflow, /npm run [^\n]*restore|E2E_MUTATIONS|playwright/i);
});

test("Phase 16G documentation keeps scheduled backup writing separate from Phase 16F monitoring", () => {
  assert.match(phase, /Phase 16F remains read-only monitoring/i);
  assert.match(phase16f, /Phase 16G/i);
  assert.match(phase16f, /production-backup/);
  assert.match(scheduling, /POS Production Backup Automation/);
  assert.match(scheduling, /production-backup/);
});

test("go-live checklist documents GitHub production backup automation and required secrets", () => {
  assert.match(checklist, /POS Production Backup Automation/);
  assert.match(checklist, /production-backup/);
  assert.match(checklist, /CLOUDINARY_CLOUD_NAME/);
  assert.match(checklist, /CLOUDINARY_API_KEY/);
  assert.match(checklist, /CLOUDINARY_API_SECRET/);
});
