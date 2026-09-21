"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("production release gate is manual, protected and non-deploying", () => {
  const workflow = read(".github/workflows/release-gate.yml");

  assert.match(workflow, /workflow_dispatch:/);
  assert.match(workflow, /environment:\s*production/);
  assert.match(workflow, /permissions:\s*[\s\S]*contents:\s*read/);
  assert.match(workflow, /cancel-in-progress:\s*false/);
  assert.doesNotMatch(workflow, /\b(vercel|render deploy|kubectl|docker push|prisma migrate deploy)\b/i);
});

test("production release gate consumes protected secrets without printing their values", () => {
  const workflow = read(".github/workflows/release-gate.yml");

  for (const name of [
    "DATABASE_URL",
    "JWT_SECRET",
    "FRONTEND_URL",
    "CLOUDINARY_CLOUD_NAME",
    "CLOUDINARY_API_KEY",
    "CLOUDINARY_API_SECRET",
  ]) {
    assert.ok(
      workflow.includes(name + ": ${{ secrets." + name + " }}"),
      `release gate should source ${name} from the matching protected secret`
    );
  }

  assert.doesNotMatch(workflow, /echo\s+["']?\$\{?(DATABASE_URL|JWT_SECRET|CLOUDINARY_[A-Z_]+)/);
  assert.doesNotMatch(workflow, /printenv|env\s*\|/);
});

test("release gate installs locked dependencies and prepares Prisma before gating", () => {
  const workflow = read(".github/workflows/release-gate.yml");

  assert.match(workflow, /Install frontend dependencies[\s\S]*run:\s*npm ci/);
  assert.match(workflow, /Install backend dependencies[\s\S]*working-directory:\s*backend[\s\S]*run:\s*npm ci/);
  assert.match(workflow, /npx prisma validate/);
  assert.match(workflow, /npx prisma generate/);
  assert.match(workflow, /Run production release gate[\s\S]*npm run release:ready/);
});

test("fresh backup read-back verification is available and enabled by default", () => {
  const workflow = read(".github/workflows/release-gate.yml");

  assert.match(workflow, /verify_stored_backup:/);
  assert.match(workflow, /default:\s*true/);
  assert.match(workflow, /if:\s*\$\{\{ inputs\.verify_stored_backup \}\}/);
  assert.match(workflow, /npm run backup:recovery:verify/);
});

test("Playwright UAT uses the repository dependency rather than installing a second runner", () => {
  const workflow = read(".github/workflows/e2e-uat.yml");
  const packageJson = JSON.parse(read("package.json"));
  const e2eReadme = read("tests/e2e/README.md");

  assert.match(packageJson.devDependencies?.["@playwright/test"] || "", /^\^?1\./);
  assert.equal(packageJson.scripts["e2e:install"], "playwright install chromium");
  assert.doesNotMatch(workflow, /npm install[^\n]*@playwright\/test/);
  assert.match(workflow, /npx playwright install --with-deps chromium/);
  assert.match(e2eReadme, /locked project dependencies/i);
});

test("Phase 16D runbook and go-live checklist document the manual non-deploying gate", () => {
  const phase = read("docs/operations/PRODUCTION_OPERATIONS.md");
  const goLive = read("docs/operations/GO_LIVE_CHECKLIST.md");

  assert.match(phase, /CI\/CD Production Release Gate/);
  assert.match(phase, /does \*\*not\*\* deploy/i);
  assert.match(phase, /DATABASE_URL/);
  assert.match(phase, /backup:recovery:verify/);
  assert.match(phase, /npm run release:ready/);
  assert.match(goLive, /POS Production Release Gate/);
  assert.match(goLive, /does not deploy either service/i);
});
