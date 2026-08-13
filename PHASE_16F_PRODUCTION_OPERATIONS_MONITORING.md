# Phase 16F — Production Operations Monitoring

Phase 16F closes the operational gap after Phase 16E. Phase 16D blocks an unsafe release and Phase 16E verifies a deployment once; Phase 16F continuously checks whether the already-deployed services remain healthy and whether backup recovery readiness remains acceptable.

The phase is monitoring-only. It does not deploy services, apply Prisma migrations, create backups, restore backups, run mutation UAT, or change business data.

## Workflow

`.github/workflows/production-monitor.yml` provides:

- hourly backend liveness/readiness and frontend reachability checks;
- a separate daily backup recovery-readiness enforcement check;
- manual execution with optional frontend/backend URL overrides;
- retry handling for transient hosting cold starts or restarts;
- least-privilege `contents: read` GitHub permissions;
- concurrency control so stale monitoring runs are cancelled.

The health job reuses the same endpoint verifier introduced in Phase 16E through:

```bash
npm run verify:production-health
```

It validates:

```text
GET /api/health/live  -> success=true, data.status=ok
GET /api/health/ready -> success=true, data.status=ready
Frontend URL          -> HTTP 2xx
```

## Dedicated GitHub environment

Create a GitHub environment named:

```text
production-monitoring
```

Scheduled monitoring must not wait for a human approval on every run. Therefore, do not configure required reviewers on this environment. Restrict deployment branches/tags to the trusted default production branch and keep the workflow itself read-only.

Add these environment variables:

```text
PRODUCTION_FRONTEND_URL=https://<production-frontend>
PRODUCTION_BACKEND_URL=https://<production-backend>
```

Add this environment secret:

```text
DATABASE_URL=<production PostgreSQL connection string>
```

The database credential is used only by the existing `backup:recovery:check --require-ready` command. For stronger least privilege, use a PostgreSQL role that can read the Company, AppSetting and AuditLog data required by the recovery checker and cannot alter application data.

Do not place credentials in repository files, workflow inputs, logs, or GitHub variables.

## Schedule

The workflow uses UTC cron schedules:

```text
17 3,9,15,21 * * *   endpoint health every 6 hours
manual only              backup recovery-readiness check
```

GitHub scheduled workflows can run later than the exact cron minute during platform load. The schedule is an operational monitor, not a real-time availability SLA.

## Recovery-readiness safety

The free-plan scheduled monitor performs endpoint health only. Backup creation, stored-file verification, and recovery-readiness enforcement are already covered by the daily Phase 16G backup workflow, so duplicating those dependency-heavy checks on a second schedule would waste Actions minutes.

A manual operational run can still enable `run_recovery_check`, which runs:

```bash
npm run backup:recovery:check -- --require-ready
```

It does **not** run `backup:recovery:verify` or `--verify-latest`. A failed manual readiness check is an operational signal that should be investigated before release or restore activity.

## Manual run

Use:

```text
Actions → POS Production Operations Monitor → Run workflow
```

The URL fields are optional overrides. Leave them blank to use `PRODUCTION_FRONTEND_URL` and `PRODUCTION_BACKEND_URL` from the `production-monitoring` environment. `run_recovery_check` defaults to enabled for a manual operational check. The scheduled health job uses the built-in Node.js verifier directly and intentionally does not install frontend dependencies.

## Failure handling

A failed workflow is an operational signal, not an instruction to perform an automatic restore or deployment. Investigate the failing layer first:

- liveness failure: process/hosting availability;
- readiness failure: database or required media-storage dependency;
- frontend failure: Vercel/domain/edge availability;
- recovery-readiness failure: scheduled backup configuration, freshness, storage reference, or prior verification state.

Do not automate destructive remediation from this workflow.

## Fresh-backup remediation on free/minimal hosting

Phase 16F intentionally remains monitoring-only. When it reports a stale or unverified stored backup, use the separate Phase 16G writer workflow:

```text
GitHub environment: production-backup
Actions → POS Production Backup Automation → Run workflow
```

A manual Phase 16G run can create a fresh enabled-company backup, read the stored asset back, and enforce recovery readiness without adding backup-writing credentials to the `production-monitoring` job. After Phase 16G passes, re-run the failed monitoring job or wait for the next scheduled monitor.

See `PHASE_16G_GITHUB_PRODUCTION_BACKUP_AUTOMATION.md`.

## Completion criteria

Phase 16F is complete when:

- the scheduled workflow exists and uses the dedicated `production-monitoring` environment;
- six-hour endpoint checks use the existing HTTPS verifier;
- daily recovery readiness is enforced without stored-file verification or data mutation;
- workflow permissions remain read-only;
- production monitoring configuration is documented;
- the go-live checklist references the ongoing monitor;
- Phase 16F contract tests pass.
