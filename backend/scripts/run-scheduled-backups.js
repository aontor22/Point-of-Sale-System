#!/usr/bin/env node
"use strict";

require("dotenv").config({ quiet: true });

const prisma = require("../src/config/prisma");
const {
  runScheduledBackups,
} = require("../src/modules/backup/backup.scheduler");

const parseArgs = (argv = process.argv.slice(2)) =>
  argv.reduce(
    (options, arg) => {
      if (arg === "--dry-run") options.dryRun = true;
      else if (arg === "--force") options.force = true;
      else if (arg.startsWith("--company-id=")) {
        options.companyId = arg.slice("--company-id=".length).trim();
      } else if (arg.startsWith("--max-companies=")) {
        options.maxCompanies = Number.parseInt(
          arg.slice("--max-companies=".length),
          10
        );
      } else if (arg === "--help" || arg === "-h") {
        options.help = true;
      } else {
        throw new Error(`Unknown argument: ${arg}`);
      }
      return options;
    },
    {
      dryRun: false,
      force: false,
      companyId: "",
      maxCompanies: undefined,
      help: false,
    }
  );

const printHelp = () => {
  console.log(`Scheduled company backup runner

Usage:
  npm run backup:scheduled:dry-run
  npm run backup:scheduled
  npm run backup:scheduled -- --company-id=<uuid>
  npm run backup:scheduled -- --force
  npm run backup:scheduled -- --max-companies=25

Options:
  --dry-run          Show which companies are due without creating backups
  --force            Run enabled companies even when they are not due
  --company-id=UUID  Limit the run to one company
  --max-companies=N  Safety limit for one runner execution
`);
};

const main = async () => {
  const options = parseArgs();

  if (options.help) {
    printHelp();
    return;
  }

  console.log("Scheduled company backup runner");
  console.log("===============================");
  console.log(`Mode: ${options.dryRun ? "dry-run" : "apply"}`);
  console.log(`Company filter: ${options.companyId || "all enabled companies"}`);
  console.log(`Force: ${options.force ? "yes" : "no"}`);

  const summary = await runScheduledBackups(options);

  for (const result of summary.results) {
    const prefix =
      result.status === "success"
        ? "✓"
        : result.status === "failed"
          ? "✗"
          : result.status === "due"
            ? "◇"
            : "–";
    const detail =
      result.status === "failed"
        ? `: ${result.error}`
        : result.nextDueAt
          ? `; next ${result.nextDueAt}`
          : "";

    console.log(
      `${prefix} ${result.companyName} [${result.frequency}] ${result.status}${detail}`
    );
  }

  console.log("\nSummary");
  console.log("=======");
  console.log(`Companies checked: ${summary.checked}`);
  console.log(`Due: ${summary.due}`);
  console.log(`Succeeded: ${summary.succeeded}`);
  console.log(`Failed: ${summary.failed}`);
  console.log(`Skipped: ${summary.skipped}`);

  if (summary.failed > 0) {
    process.exitCode = 1;
  }
};

main()
  .catch((error) => {
    console.error(`Scheduled backup runner stopped: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch (_error) {
      // Process exit remains controlled by the runner result.
    }
  });
