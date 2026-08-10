#!/usr/bin/env node
"use strict";

require("dotenv").config({ quiet: true });

const prisma = require("../src/config/prisma");
const {
  getBackupRecoveryStatus,
  listBackupRecoveryStatuses,
  verifyStoredBackupRecord,
} = require("../src/modules/backup/backup.recovery");

const parseArgs = (argv = process.argv.slice(2)) =>
  argv.reduce(
    (options, arg) => {
      if (arg.startsWith("--company-id=")) {
        options.companyId = arg.slice("--company-id=".length).trim();
      } else if (arg.startsWith("--max-companies=")) {
        options.maxCompanies = Number.parseInt(arg.slice("--max-companies=".length), 10);
      } else if (arg === "--verify-latest") {
        options.verifyLatest = true;
      } else if (arg === "--require-ready") {
        options.requireReady = true;
      } else if (arg === "--help" || arg === "-h") {
        options.help = true;
      } else {
        throw new Error(`Unknown argument: ${arg}`);
      }
      return options;
    },
    {
      companyId: "",
      maxCompanies: process.env.BACKUP_RECOVERY_MAX_COMPANIES || 250,
      verifyLatest: false,
      requireReady: false,
      help: false,
    }
  );

const printHelp = () => {
  console.log(`Backup recovery readiness checker

Usage:
  npm run backup:recovery:check
  npm run backup:recovery:check -- --company-id=<uuid>
  npm run backup:recovery:verify
  npm run backup:recovery:verify -- --company-id=<uuid>
  npm run release:ready

Options:
  --company-id=UUID   Check one company only
  --max-companies=N   Safety limit for active companies checked (default 250)
  --verify-latest     Read back and validate each latest stored backup
  --require-ready     Exit non-zero when any checked company is not recovery-ready
`);
};

const marker = (status) => {
  if (status === "healthy") return "✓";
  if (status === "attention") return "!";
  if (status === "inactive") return "-";
  return "✗";
};

const main = async () => {
  const options = parseArgs();
  if (options.help) {
    printHelp();
    return;
  }

  let statuses = await listBackupRecoveryStatuses({
    companyId: options.companyId,
    maxCompanies: options.maxCompanies,
  });

  if (options.verifyLatest) {
    for (const status of statuses) {
      const backupId = status.latestStoredBackup?.id;
      if (!backupId) continue;

      process.stdout.write(`Verifying ${status.company.name} latest stored backup... `);
      try {
        const result = await verifyStoredBackupRecord({
          backupId,
          companyId: status.company.id,
        });
        console.log(result.verified ? "verified" : "failed");
      } catch (error) {
        console.log(`failed (${error.message})`);
      }
    }

    statuses = [];
    const refreshed = await listBackupRecoveryStatuses({
      companyId: options.companyId,
      maxCompanies: options.maxCompanies,
    });
    statuses.push(...refreshed);
  }

  console.log("\nBackup recovery readiness");
  console.log("=========================");

  if (!statuses.length) {
    console.log("No active companies matched the check.");
    return;
  }

  for (const status of statuses) {
    const latest = status.latestStoredBackup?.createdAt || "none";
    const verified = status.latestStoredBackup?.verification?.verifiedAt || "never";
    console.log(
      `${marker(status.status)} ${status.company.name}: ${status.status}; ` +
        `scheduled=${status.schedule.autoBackup ? status.schedule.frequency : "off"}; ` +
        `latest=${latest}; verified=${verified}`
    );
    if (!status.recoveryReady) console.log(`  ${status.recommendation}`);
  }

  const ready = statuses.filter((item) => item.recoveryReady).length;
  console.log(`\nRecovery-ready: ${ready}/${statuses.length}`);

  if (options.requireReady && ready !== statuses.length) {
    process.exitCode = 1;
  }
};

main()
  .catch((error) => {
    console.error(`Backup recovery check failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (_error) {
      // Exit status is controlled by the readiness result.
    }
  });
