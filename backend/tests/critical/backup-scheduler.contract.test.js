"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const test = require("node:test");
const Module = require("node:module");

const backendRoot = path.resolve(__dirname, "../..");
const schedulerPath = path.join(
  backendRoot,
  "src/modules/backup/backup.scheduler.js"
);
const storagePath = path.join(
  backendRoot,
  "src/modules/backup/backup.storage.js"
);
const controllerPath = path.join(
  backendRoot,
  "src/modules/backup/backup.controller.js"
);
const routesPath = path.join(
  backendRoot,
  "src/modules/backup/backup.routes.js"
);
const packagePath = path.join(backendRoot, "package.json");
const frontendRoot = path.resolve(backendRoot, "..");

const loadSchedulerWithMocks = () => {
  const originalLoad = Module._load;
  const prismaMock = {};
  const storageMock = {
    deleteScheduledBackup: async () => ({ deleted: true }),
    uploadScheduledBackup: async () => ({
      publicId: "zensoft-pos/companies/company-a/backups/example.json",
      bytes: 100,
      resourceType: "raw",
      deliveryType: "authenticated",
      format: "json",
    }),
  };
  const controllerMock = {
    exportCompanyBackup: async () => {},
  };

  Module._load = function patchedLoad(request, parent, isMain) {
    if (request === "../../config/prisma" && parent?.filename === schedulerPath) {
      return prismaMock;
    }
    if (request === "./backup.storage" && parent?.filename === schedulerPath) {
      return storageMock;
    }
    if (request === "./backup.controller" && parent?.filename === schedulerPath) {
      return controllerMock;
    }
    return originalLoad.call(this, request, parent, isMain);
  };

  delete require.cache[require.resolve(schedulerPath)];
  try {
    return require(schedulerPath);
  } finally {
    Module._load = originalLoad;
    delete require.cache[require.resolve(schedulerPath)];
  }
};

test("scheduled backup frequency calculations cover hourly daily weekly and monthly", () => {
  const { getNextDueAt } = loadSchedulerWithMocks();
  const start = new Date("2026-01-31T10:00:00.000Z");

  assert.equal(
    getNextDueAt({ lastRunAt: start, frequency: "Hourly" }).toISOString(),
    "2026-01-31T11:00:00.000Z"
  );
  assert.equal(
    getNextDueAt({ lastRunAt: start, frequency: "Daily" }).toISOString(),
    "2026-02-01T10:00:00.000Z"
  );
  assert.equal(
    getNextDueAt({ lastRunAt: start, frequency: "Weekly" }).toISOString(),
    "2026-02-07T10:00:00.000Z"
  );
  assert.equal(
    getNextDueAt({ lastRunAt: start, frequency: "Monthly" }).toISOString(),
    "2026-02-28T10:00:00.000Z"
  );
});

test("scheduled backup due checks guarantee one Daily backup per UTC day and support force mode", () => {
  const { isBackupDue } = loadSchedulerWithMocks();

  assert.equal(
    isBackupDue({
      lastRunAt: new Date("2026-07-18T23:59:00.000Z"),
      frequency: "Daily",
      now: new Date("2026-07-19T00:01:00.000Z"),
    }),
    true,
    "a Daily backup from the previous UTC date must be due even when 24 hours have not elapsed"
  );
  assert.equal(
    isBackupDue({
      lastRunAt: new Date("2026-07-19T00:01:00.000Z"),
      frequency: "Daily",
      now: new Date("2026-07-19T23:59:00.000Z"),
    }),
    false,
    "a second Daily backup on the same UTC date should be skipped"
  );
  assert.equal(
    isBackupDue({
      lastRunAt: new Date("2026-07-18T12:00:00.000Z"),
      frequency: "Weekly",
      now: new Date("2026-07-19T12:00:00.000Z"),
    }),
    false,
    "non-Daily frequencies keep their interval semantics"
  );
  assert.equal(
    isBackupDue({
      lastRunAt: new Date("2026-07-18T12:00:00.000Z"),
      frequency: "Monthly",
      now: new Date("2026-07-18T12:00:01.000Z"),
      force: true,
    }),
    true
  );
});

test("backup settings are grouped by company and autoBackup values are parsed safely", () => {
  const { groupBackupSettings, toBoolean } = loadSchedulerWithMocks();
  const grouped = groupBackupSettings([
    { companyId: "a", key: "autoBackup", value: "true" },
    { companyId: "a", key: "backupFrequency", value: "Weekly" },
    { companyId: "b", key: "autoBackup", value: "false" },
    { companyId: "b", key: "unrelated", value: "ignored" },
  ]);

  assert.deepEqual(grouped.get("a"), {
    autoBackup: true,
    backupFrequency: "Weekly",
  });
  assert.deepEqual(grouped.get("b"), {
    autoBackup: false,
  });
  assert.equal(toBoolean("enabled"), true);
  assert.equal(toBoolean("false"), false);
});

test("scheduled backups use authenticated raw Cloudinary assets and expiring signed downloads", () => {
  const source = fs.readFileSync(storagePath, "utf8");

  assert.match(source, /resource_type:\s*["']raw["']/);
  assert.match(source, /type:\s*["']authenticated["']/);
  assert.match(source, /private_download_url/);
  assert.match(source, /expires_at/);
  assert.match(source, /attachment:\s*true/);
  assert.match(source, /BACKUP_MAX_FILE_BYTES/);
});

test("scheduled runner reuses the verified company backup payload without creating a manual audit", () => {
  const schedulerSource = fs.readFileSync(schedulerPath, "utf8");
  const controllerSource = fs.readFileSync(controllerPath, "utf8");

  assert.match(schedulerSource, /exportCompanyBackup/);
  assert.match(schedulerSource, /backupContext:\s*\{[\s\S]*skipAudit:\s*true/);
  assert.match(controllerSource, /if\s*\(!req\.backupContext\?\.skipAudit\)/);
  assert.match(schedulerSource, /action:\s*["']scheduled_export["']/);
  assert.match(schedulerSource, /status:\s*["']FAILED["']/);
  assert.match(schedulerSource, /expireOldScheduledBackups/);
});

test("stored backup downloads remain company scoped and permission protected", () => {
  const routesSource = fs.readFileSync(routesPath, "utf8");
  const controllerSource = fs.readFileSync(controllerPath, "utf8");

  assert.match(
    routesSource,
    /["']\/history\/:backupId\/download["'][\s\S]*\bauth\b[\s\S]*permission\(["']settings\.backup\.download["']\)/
  );
  assert.match(controllerSource, /action:\s*["']scheduled_export["']/);
  assert.match(controllerSource, /companyId:\s*req\.user\.companyId/);
  assert.match(controllerSource, /createScheduledBackupDownloadUrl/);
  assert.match(controllerSource, /Cache-Control["'],\s*["']no-store["']/);
});

test("frontend history exposes downloads only for stored scheduled backups", () => {
  const serviceSource = fs.readFileSync(
    path.join(frontendRoot, "frontend/src/services/backupService.js"),
    "utf8"
  );
  const pageSource = fs.readFileSync(
    path.join(frontendRoot, "frontend/src/pages/settings/SettingsPage.jsx"),
    "utf8"
  );

  assert.match(serviceSource, /history\/\$\{encodeURIComponent\(backupId\)\}\/download/);
  assert.match(pageSource, /item\.downloadAvailable/);
  assert.match(pageSource, /handleDownloadStoredBackup/);
  assert.match(pageSource, /Scheduled backup/);
});

test("package scripts provide dry-run and apply commands for the scheduler", () => {
  const packageJson = JSON.parse(fs.readFileSync(packagePath, "utf8"));

  assert.equal(
    packageJson.scripts["backup:scheduled:dry-run"],
    "node scripts/run-scheduled-backups.js --dry-run"
  );
  assert.equal(
    packageJson.scripts["backup:scheduled"],
    "node scripts/run-scheduled-backups.js"
  );
});
