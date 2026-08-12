# Phase 16G — GitHub Production Backup Automation

Phase 16G provides a hosting-independent production backup runner for environments where the web-service plan does not provide an always-available shell or cron service. It uses the existing scheduled-backup and recovery-verification code; no new backup format, Prisma model, migration, or restore path is introduced.

## Workflow

`.github/workflows/production-backup.yml` provides:

- an hourly GitHub Actions trigger;
- an explicit manual `Run workflow` trigger;
- due-only scheduled execution for normal hourly runs;
- an optional forced fresh backup for manual runs, enabled by default;
- authenticated Cloudinary storage through the existing backup storage module;
- immediate read-back verification of the latest stored backups;
- a final `--require-ready` recovery-readiness gate;
- concurrency protection so two production backup cycles do not overlap;
- least-privilege repository permission (`contents: read`).

The hourly GitHub trigger does **not** mean every company receives an hourly backup. The existing application setting remains authoritative:

```text
Hourly / Daily / Weekly / Monthly
```

Normal scheduled runs execute:

```bash
npm run backup:scheduled
```

The runner checks each enabled company's saved frequency and skips companies that are not due.

A manual run defaults to:

```bash
npm run backup:scheduled -- --force
```

This is intended for incidents such as a stale recovery-readiness state where an operator explicitly needs a fresh backup now.

After backup creation/skipping, the workflow executes:

```bash
npm run backup:recovery:verify
npm run backup:recovery:check -- --require-ready
```

A GitHub run is green only when the latest stored backup can be read back and every checked active company is recovery-ready.

## Dedicated GitHub environment

Create a GitHub environment named:

```text
production-backup
```

Because this job is scheduled, do not require a human reviewer on this environment. Restrict branches/tags to the trusted production/default branch if desired.

Add these **environment secrets**:

```text
DATABASE_URL
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

Add this optional **environment variable** only if production uses a non-default Cloudinary folder prefix:

```text
CLOUDINARY_FOLDER_PREFIX=zensoft-pos
```

The workflow validates only the presence of required secrets; it never prints their values.

## Schedule

The workflow uses:

```text
7 * * * *
```

GitHub cron is UTC. The job runs hourly and lets `backup:scheduled` decide which companies are actually due. This preserves Hourly, Daily, Weekly and Monthly application settings without needing four separate infrastructure schedules.

Scheduled workflows run from the repository's default branch. Keep the production backup workflow present on that branch after merging the backend work.

## Manual stale-backup recovery

When Phase 16F reports a stale backup:

```text
Actions → POS Production Backup Automation → Run workflow
```

Leave `force_backup` enabled and run the workflow. A successful run creates a fresh backup for each enabled company, verifies its stored copy, and enforces recovery readiness.

Then re-run the failed Phase 16F monitoring job or wait for the next monitor cycle.

## Safety boundaries

This workflow intentionally **does** create stored backups and writes the existing scheduled-backup/verification audit metadata. It may also delete expired backup assets according to each company's configured retention policy because that cleanup is part of the existing scheduler.

It does **not**:

- deploy frontend or backend code;
- run Prisma migrations;
- restore a database;
- execute Playwright mutation UAT;
- modify normal POS business records as a remediation action;
- expose database or Cloudinary credentials in workflow output.

Do not add automatic restore or deployment actions to this workflow.

## Relationship to Phase 16F

Phase 16F remains read-only monitoring. It should continue to fail when backup recovery readiness becomes stale or invalid. Phase 16G is the separate controlled backup writer that prevents normal scheduling gaps and provides an explicit manual remediation path.

Keeping monitoring and backup creation separate means a monitoring failure cannot silently restore, deploy, or mutate production data.

## Completion criteria

Phase 16G is complete when:

- the `production-backup` GitHub environment exists with the required secrets;
- a manual forced run creates and verifies a fresh production backup;
- `backup:recovery:check -- --require-ready` passes in the same workflow;
- Phase 16F can subsequently report recovery readiness as healthy;
- the workflow is merged to the repository default branch so its schedule can execute;
- Phase 16C–16G contract tests and project integrity/security checks pass.
