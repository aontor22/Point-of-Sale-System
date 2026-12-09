"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");

const root = path.resolve(__dirname, "../../..");
const read = (file) => fs.readFileSync(path.join(root, file), "utf8");

test("backup routes expose protected recovery status and read-back verification", () => {
  const source = read("backend/src/modules/backup/backup.routes.js");
  assert.match(source, /router\.get\("\/recovery-status", auth, permission\("settings\.backup\.history"\), getRecoveryStatus\)/);
  assert.match(source, /"\/history\/:backupId\/verify"/);
  assert.match(source, /permission\("settings\.backup\.verify"\)/);
});

test("stored backup verification is bounded, company-scoped and persists verification metadata", () => {
  const source = read("backend/src/modules/backup/backup.recovery.js");
  assert.match(source, /BACKUP_VERIFY_TIMEOUT_MS/);
  assert.match(source, /BACKUP_MAX_FILE_BYTES/);
  assert.match(source, /createScheduledBackupDownloadUrl/);
  assert.match(source, /validateBackupPayload/);
  assert.match(source, /auditChecksumMatches/);
  assert.match(source, /metadata:\s*\{[\s\S]*verification/);
  assert.match(source, /status:\s*verified \? "verified" : "failed"/);
});


test("authenticated raw backup download keeps the raw file extension in the Cloudinary public ID", () => {
  const source = read("backend/src/modules/backup/backup.storage.js");
  assert.match(source, /resource_type:\s*"raw"/);
  assert.match(source, /private_download_url\(\s*publicId,\s*format,/);
  assert.doesNotMatch(source, /publicIdWithoutExtension/);
  assert.doesNotMatch(source, /replace\(\/\\\.json\$\/i/);
});

test("recovery readiness differentiates healthy attention critical and unconfigured states", () => {
  const source = read("backend/src/modules/backup/backup.recovery.js");
  for (const state of ["healthy", "attention", "critical", "not-configured", "inactive"]) {
    assert.match(source, new RegExp(`status: \\"${state}\\"`));
  }
  assert.match(source, /recoveryReady:\s*true/);
  assert.match(source, /recoveryReady:\s*false/);
});

test("release readiness scripts require preflight migrations and recovery readiness", () => {
  const backendPackage = JSON.parse(read("backend/package.json"));
  const rootPackage = JSON.parse(read("package.json"));

  assert.equal(
    backendPackage.scripts["backup:recovery:check"],
    "node scripts/check-backup-recovery.js"
  );
  assert.equal(
    backendPackage.scripts["backup:recovery:verify"],
    "node scripts/check-backup-recovery.js --verify-latest"
  );
  assert.match(backendPackage.scripts["release:ready"], /preflight/);
  assert.match(backendPackage.scripts["release:ready"], /verify:migrations/);
  assert.match(backendPackage.scripts["release:ready"], /--require-ready/);
  assert.match(rootPackage.scripts["release:ready"], /release:verify/);
  assert.match(rootPackage.scripts["release:ready"], /backend run release:ready/);
});

test("backup settings UI exposes recovery readiness and stored verification without destructive restore", () => {
  const service = read("frontend/src/services/backupService.js");
  const page = read("frontend/src/pages/settings/SettingsPage.jsx");

  assert.match(service, /\/backup\/recovery-status/);
  assert.match(service, /\/backup\/history\/\$\{encodeURIComponent\(backupId\)\}\/verify/);
  assert.match(page, /Recovery Readiness/);
  assert.match(page, /Verify Latest Stored Backup/);
  assert.match(page, /handleVerifyStoredBackup/);
  assert.doesNotMatch(service, /\/backup\/restore\/apply/);
});

test("disaster recovery and go-live runbooks make destructive restore limitations explicit", () => {
  const dr = read("docs/operations/DISASTER_RECOVERY_RUNBOOK.md");
  const goLive = read("docs/operations/GO_LIVE_CHECKLIST.md");

  assert.match(dr, /does \*\*not\*\* automatically overwrite production business data/i);
  assert.match(dr, /isolated recovery database\/environment/i);
  assert.match(dr, /backup:recovery:verify/);
  assert.match(goLive, /npm run release:ready/);
  assert.match(goLive, /Playwright read-only production UAT passes/);
});

test("backup scheduler and recovery read normalized persisted settings keys", () => {
  const scheduler = read("backend/src/modules/backup/backup.scheduler.js");
  const recovery = read("backend/src/modules/backup/backup.recovery.js");
  const settings = read("backend/src/modules/settings/settings.controller.js");

  assert.match(settings, /const key = normalizeSlug\(rawKey\)/);
  assert.match(scheduler, /"autobackup"/);
  assert.match(scheduler, /BACKUP_SETTING_QUERY_KEYS/);
  assert.match(scheduler, /normalizeSettingKey\(row\.key\)/);
  assert.match(scheduler, /parseStoredSettingValue\(row\.value\)/);
  assert.match(recovery, /"autobackup"/);
  assert.match(recovery, /RECOVERY_SETTING_QUERY_KEYS/);
  assert.match(recovery, /normalizeSettingKey\(row\?\.key\)/);
  assert.match(recovery, /parseStoredSettingValue\(row\.value\)/);
});
