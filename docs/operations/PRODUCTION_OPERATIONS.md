# Production Operations

This document consolidates the production release, verification, monitoring, backup, subscription, reminder, GitHub Actions, and runtime guidance that previously lived in separate phase notes.

---

# Phase 16D — CI/CD Production Release Gate

Phase 16D converts the existing local release-readiness checks into an explicit GitHub Actions production gate. It does **not** deploy the frontend, backend, or database.

## What the gate checks

The manual workflow `.github/workflows/release-gate.yml` runs against the protected GitHub `production` environment and:

1. validates that the required production secrets exist without printing their values;
2. installs the locked frontend and backend dependencies with `npm ci`;
3. validates the Prisma schema and generates the Prisma client;
4. by default, reads back and verifies the latest stored backup for every active company;
5. runs `npm run release:ready` from the repository root.

The existing root release command already combines the complete source/build/test verification with the backend release-readiness gate. The backend gate checks preflight, production migration status, and backup recovery readiness.

A failed step blocks the workflow. No deployment step follows it automatically.

## Required GitHub production environment

Create or use a GitHub Actions environment named:

```text
production
```

Configure these **environment secrets**:

```text
DATABASE_URL
JWT_SECRET
FRONTEND_URL
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

Use the same production values as the deployed backend. Do not commit them to the repository and do not expose them as frontend `VITE_` variables.

Recommended GitHub environment protection:

- require approval before the `production` job starts;
- restrict deployment branches to the release branch(es) you actually use;
- keep production secrets only in the protected environment.

## Running the gate

In GitHub:

```text
Actions → POS Production Release Gate → Run workflow
```

`verify_stored_backup` defaults to `true`. Keep it enabled for a normal production release so the latest stored backup is actually downloaded and validated immediately before the readiness check. The workflow executes:

```bash
npm run backup:recovery:verify
```

Turn it off only when you intentionally want to use the most recently persisted verification state. The final recovery-readiness check still runs and can fail the gate.

## Playwright CI cleanup

The repository already pins `@playwright/test` in `package.json` / `package-lock.json`. Phase 16D removes the extra workflow install of an older Playwright version. CI now uses the locked project dependency and only installs the Chromium browser binaries.

Local setup after `npm ci`:

```bash
npm run e2e:install
```

Production UAT remains a separate manual workflow and is not automatically coupled to deployment.

## Acceptance criteria

Phase 16D is complete when:

- the release workflow is manual and uses the protected `production` environment;
- no production secret value is echoed;
- locked dependencies are installed with `npm ci`;
- Prisma is validated/generated before the release gate;
- fresh backup read-back verification is enabled by default;
- `npm run release:ready` is the final blocking gate;
- the workflow contains no deployment command;
- Production UAT uses the repository Playwright version instead of installing a second version;
- the Phase 16D contract test passes.

---

# Phase 16E — Post-Deployment Production Verification Gate

Phase 16E closes the verification gap after a production deployment. It adds a manual, protected GitHub Actions workflow that checks the already-deployed services. It does **not** deploy, migrate, modify, suspend, archive, create, or delete production data.

## What it verifies

The workflow `.github/workflows/post-deploy-verify.yml` runs in the protected GitHub `production` environment and:

1. requires the deployed frontend and backend URLs;
2. validates that production UAT credentials exist without printing their values;
3. installs the locked frontend dependencies with `npm ci`;
4. checks backend `/api/health/live` and `/api/health/ready`;
5. confirms the deployed frontend is reachable;
6. validates the protected-route E2E catalog;
7. installs Chromium for the repository's locked Playwright version;
8. runs the existing production browser UAT with `E2E_MUTATIONS=0`.

The endpoint verifier retries transient failures so a recently restarted hosting service can become ready, but the workflow fails if liveness, readiness, frontend reachability, route coverage, authentication, page rendering, or read-only UAT ultimately fails.

## Required GitHub production environment secrets

The existing production UAT secrets are required:

```text
E2E_SUPERADMIN_EMAIL
E2E_SUPERADMIN_PASSWORD
```

Use a dedicated production audit/UAT account with the minimum permissions needed for the read-only suite. Do not commit credentials.

## Running the verification

In GitHub:

```text
Actions → POS Post-Deployment Verification → Run workflow
```

Provide:

```text
frontend_url = deployed Vercel frontend URL
backend_url  = deployed Render backend URL, with or without /api
```

The endpoint checker can also be run locally:

```bash
POST_DEPLOY_FRONTEND_URL=https://frontend.example.com \
POST_DEPLOY_BACKEND_URL=https://backend.example.com \
npm run verify:post-deploy
```

Production verification requires HTTPS. Local HTTP testing is possible only when explicitly setting `ALLOW_INSECURE_POST_DEPLOY_URLS=1`.

## Safety boundaries

- no deployment commands;
- no `prisma migrate deploy`;
- no database credentials are required by this workflow;
- no lifecycle mutation UAT;
- `E2E_MUTATIONS` is explicitly forced to `0`;
- no production secret values are printed.

## Acceptance criteria

Phase 16E is complete when:

- the workflow is manual and protected by the `production` environment;
- backend live and ready endpoints must both return successful health payloads;
- frontend reachability must pass;
- E2E route catalog validation runs before browser UAT;
- Playwright uses the repository's locked dependency;
- production browser UAT runs with mutations disabled;
- reports/traces are retained on success or failure;
- the workflow contains no deployment, migration, or mutation command;
- Phase 16E contract tests pass.

---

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

See `PRODUCTION_OPERATIONS.md`.

## Completion criteria

Phase 16F is complete when:

- the scheduled workflow exists and uses the dedicated `production-monitoring` environment;
- six-hour endpoint checks use the existing HTTPS verifier;
- daily recovery readiness is enforced without stored-file verification or data mutation;
- workflow permissions remain read-only;
- production monitoring configuration is documented;
- the go-live checklist references the ongoing monitor;
- Phase 16F contract tests pass.

---

# Phase 16G — GitHub Production Backup Automation

Phase 16G provides a hosting-independent production backup runner for environments where the web-service plan does not provide an always-available shell or cron service. It uses the existing scheduled-backup and recovery-verification code; no new backup format, Prisma model, migration, or restore path is introduced.

## Workflow

`.github/workflows/production-backup.yml` provides:

- one automatic GitHub Actions backup window per day in free-plan mode;
- an explicit manual `Run workflow` trigger;
- one automatic backup per UTC calendar day for companies configured as `Daily`;
- an optional forced fresh backup for manual runs, enabled by default;
- authenticated Cloudinary storage through the existing backup storage module;
- immediate read-back verification of the latest stored backups;
- a final `--require-ready` recovery-readiness gate;
- concurrency protection so two production backup cycles do not overlap;
- least-privilege repository permission (`contents: read`).

Free-plan mode intentionally opens one automatic backup window per day. Normal scheduled runs execute:

```bash
npm run backup:scheduled
```

For `Daily`, the scheduler uses calendar-day semantics: once the UTC date changes, a company with no successful scheduled backup on the new date is due even if the previous GitHub run completed slightly less than 24 hours earlier. This prevents GitHub cron jitter from skipping an entire day. Weekly and Monthly keep their interval-based due logic. If a company is configured for Hourly, GitHub free-plan mode can only service it at the daily infrastructure window; use a paid/self-hosted scheduler if true hourly recovery points are required.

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
7 2 * * *
```

GitHub cron is UTC. The automatic backup window runs once per day at 02:07 UTC. This is the zero-cost GitHub Actions profile; manual forced backups remain available at any time. A company configured as `Daily` is backed up once per UTC calendar day, so the run does not depend on matching the exact `last backup + 24 hours` timestamp. Weekly/Monthly companies are still skipped until due.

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

---

# Phase 16H — GitHub Production Subscription Reconciliation

Phase 16H moves the existing subscription lifecycle scheduler to GitHub Actions so production subscription state remains current even when the hosting plan does not provide a free shell or cron service.

No new subscription model, payment engine, migration, or billing behavior is introduced. The workflow invokes the already-tested backend command:

```bash
npm run subscriptions:reconcile
```

## Workflow

`.github/workflows/production-subscription-reconcile.yml` provides:

- one daily GitHub Actions schedule at 02:27 UTC in free-plan mode;
- a manual `Run workflow` trigger;
- concurrency protection so two reconciliation cycles do not overlap;
- a trusted-default-branch guard for both scheduled and manual production runs;
- a dedicated `production-subscriptions` GitHub environment;
- locked backend dependency installation and Prisma client generation;
- the existing subscription lifecycle reconciliation command;
- least-privilege repository permission (`contents: read`).

The schedule is intentionally offset from Phase 16G backup automation and Phase 16F endpoint monitoring.

## What reconciliation may change

The existing `reconcileSubscriptionLifecycle` transaction remains authoritative. Depending on current subscription dates and flags, a successful cycle may:

- normalize an active subscription status;
- move an expired subscription into Grace while its grace window remains valid;
- mark a subscription Expired or Cancelled after its allowed period ends;
- clear a company's `currentSubscriptionId` when that current subscription is no longer valid;
- increment tenant user `authVersion` values when access must be revoked;
- create a `Renewal Due` transaction for eligible auto-renew subscriptions when one does not already exist;
- write a Super Admin system activity record for the scheduled reconciliation.

It does **not** charge a card, collect a payment, mark an unpaid renewal as paid, deploy code, migrate the database, create/restore backups, or run browser mutation tests.

## Dedicated GitHub environment

Create a GitHub environment named:

```text
production-subscriptions
```

Because this job is scheduled, do not require a human reviewer on this environment. Prefer restricting deployment branches/tags to the repository default production branch as an additional GitHub-side control; the workflow itself also refuses to run from a non-default branch.

Add this environment secret:

```text
DATABASE_URL
```

Use the same production PostgreSQL connection value used by the backend. Do not store it as an environment variable or commit it to the repository.

No Cloudinary or frontend URL secret is required for subscription reconciliation.

## Schedule

The workflow uses:

```text
27 2 * * *
```

GitHub cron is UTC. Free-plan mode performs one lifecycle reconciliation per day at 02:27 UTC. This can delay an expiry/grace transition by less than one day compared with an hourly runner, while dramatically reducing hosted-runner minutes. Scheduled workflows execute from the repository default branch.

## Manual verification

After configuring the environment:

```text
Actions → POS Production Subscription Reconciliation → Run workflow
```

A successful run should show these steps green:

```text
Enforce trusted default branch
Validate production subscription secret
Install locked backend dependencies
Generate Prisma client
Reconcile subscription lifecycle
```

The reconciliation command prints a summary containing counts such as reviewed, active, grace, expired, cancelled, renewalDueCreated and sessionsRevoked.

## Safety and concurrency

The backend reconciliation code already locks company rows before subscription rows and uses the same lock order as manual activation/renewal/cancellation flows. Phase 16H adds GitHub workflow concurrency on top so scheduled workflow instances do not overlap each other.

Do not configure a second external scheduler for `npm run subscriptions:reconcile` while this workflow is enabled. Manual Super Admin reconciliation remains available for operator-driven use, but there should be only one automatic scheduler.

## Relationship to previous phases

- Phase 16C: disaster recovery and stored-backup verification foundation.
- Phase 16D: pre-release production gate.
- Phase 16E: post-deployment read-only verification.
- Phase 16F: ongoing production monitoring.
- Phase 16G: production backup creation and verification automation.
- Phase 16H: production subscription lifecycle reconciliation automation.

Together these phases remove the remaining dependency on paid Render shell/cron access for the covered operational jobs.

---

# Phase 16I — GitHub Production Payment Reminder Automation

Phase 16I schedules the existing overdue-invoice reminder runner with GitHub Actions so production reminders continue to operate when the hosting plan does not provide a free shell or cron service.

No new payment collection, invoice mutation, SMTP provider, or reminder policy is introduced. The workflow invokes the existing backend command:

```bash
npm run payments:remind -- --max-companies=100
```

## Workflow

`.github/workflows/production-payment-reminders.yml` provides:

- one scheduled run per day at `02:47 UTC`;
- a manual `Run workflow` trigger;
- concurrency protection so reminder cycles cannot overlap;
- a trusted-default-branch guard for scheduled and manual production runs;
- a dedicated `production-payment-reminders` GitHub environment;
- locked backend dependency installation and Prisma client generation;
- the existing payment reminder command;
- least-privilege repository permission (`contents: read`).

The daily schedule is deliberate. Existing in-app reminder notifications have a 1,440-minute deduplication window, while the optional tenant admin email is not independently deduplicated by the scheduler. Running this job once per day preserves the intended reminder cadence and avoids hourly email repetition.

## What the existing reminder runner does

For active companies, the existing scheduler:

- reads each tenant's `autoPaymentReminder`, sale-alert, push-notification, and admin-alert-email settings;
- finds completed or partially returned sales with an outstanding due amount and a due date earlier than the current time;
- creates warning notifications for eligible active tenant users, preferring ADMIN users when present;
- retains the existing 24-hour in-app notification deduplication;
- sends a tenant admin email only when a valid alert recipient is configured and the tenant SMTP settings are usable;
- logs email-send failures without inventing a successful email delivery.

It does **not** collect money, change an invoice balance, mark an invoice paid, alter subscription billing, deploy code, migrate the database, create/restore backups, or run browser mutation tests.

## Dedicated GitHub environment

Create a GitHub environment named:

```text
production-payment-reminders
```

Because the job is scheduled, do not require a human reviewer on this environment. Prefer restricting deployment branches/tags to the repository default production branch as an additional GitHub-side control; the workflow itself also refuses to run from a non-default branch.

Add this environment secret:

```text
DATABASE_URL
```

Use the same production PostgreSQL connection value used by the backend. Store the full value as an environment **secret**, not a variable.

No frontend URL, Cloudinary, JWT, or global SMTP secret is required by this workflow. Tenant SMTP configuration is already stored and resolved through the existing POS settings system.

## Schedule

The workflow uses:

```text
47 2 * * *
```

GitHub cron is UTC. The job runs once daily at 02:47 UTC, after the daily backup and subscription lifecycle jobs. It is also separated from the four-times-daily endpoint monitor.

## Manual verification

After configuring the environment:

```text
Actions → POS Production Payment Reminders → Run workflow
```

Select the repository default branch (`main`). A successful run should show these steps green:

```text
Enforce trusted default branch
Validate production payment-reminder secret
Install locked backend dependencies
Generate Prisma client
Run overdue-payment reminders
```

The runner prints JSON totals such as `companies`, `overdue`, `notified`, and `emailsSent`.

A successful workflow with `overdue: 0` is valid; it simply means no currently overdue invoice matched the enabled reminder policy.

## Safety and single-scheduler rule

Do not configure a second automatic scheduler for `npm run payments:remind` while this GitHub workflow is enabled. Manual runs remain available for operator verification, but there should be only one automatic production reminder scheduler.

The workflow is allowed to create notification records and, when tenant email settings permit, send reminder email. Those are the intended side effects of this phase. It is not a payment-processing workflow.

## Relationship to previous phases

- Phase 16C: disaster recovery and stored-backup verification foundation.
- Phase 16D: pre-release production gate.
- Phase 16E: post-deployment read-only verification.
- Phase 16F: ongoing production monitoring.
- Phase 16G: production backup creation and verification automation.
- Phase 16H: production subscription lifecycle reconciliation automation.
- Phase 16I: production overdue-payment reminder automation.

Together these phases remove the remaining dependency on paid Render shell/cron access for the covered operational jobs.

---

# Phase 16J — GitHub Free Actions Optimization

Phase 16J reduces recurring GitHub-hosted Actions usage while preserving the production backup, health, subscription, reminder, release and UAT safety boundaries introduced in Phases 16D–16I.

## Free-plan recurring schedule

All cron schedules are UTC:

```text
02:07              POS Production Backup Automation       daily
02:27              POS Production Subscription Reconciliation daily
02:47              POS Production Payment Reminders       daily
03:17,09:17,
15:17,21:17        POS Production Operations Monitor      every 6 hours
```

This produces seven recurring workflow starts per day instead of the previous hourly backup + hourly monitor + hourly subscription schedules.

## Backup trade-off

The free-plan backup infrastructure window runs once per day. `Daily` companies are guaranteed one successful scheduled backup per UTC calendar day; the scheduler does not require the GitHub run to occur after the exact previous completion time + 24 hours. Weekly/Monthly settings still use their normal due intervals.

A company configured for `Hourly` cannot receive true hourly automatic backups from this zero-cost GitHub-hosted profile. Use the manual force action for an immediate backup, or use a paid/self-hosted scheduler when hourly recovery points are a business requirement.

Every successful automatic or manual backup cycle still performs:

```bash
npm run backup:recovery:verify
npm run backup:recovery:check -- --require-ready
```

## Monitoring optimization

Endpoint health remains read-only and runs four times per day. The health script uses Node built-ins only, so the workflow no longer runs `npm ci` for frontend dependencies.

The previous scheduled recovery-readiness job is removed because Phase 16G already verifies the stored backup and enforces recovery readiness every automatic backup cycle. A manual Phase 16F run can still request the read-only recovery-readiness check.

## Subscription and payment optimization

Subscription reconciliation runs once daily at 02:27 UTC. This may delay an expiry/grace transition by less than one day compared with the former hourly runner, but keeps the existing lifecycle logic unchanged and does not auto-charge or invent paid renewals.

Payment reminders remain daily and move to 02:47 UTC so they run after subscription reconciliation. Existing 24-hour in-app deduplication and optional tenant-admin email behavior are unchanged.

## CI and artifact optimization

`POS Project CI` remains event-driven and keeps its existing `cancel-in-progress: true` behavior so obsolete runs for the same ref are cancelled without weakening required branch checks. Phase 16J intentionally does not add workflow-level path filters because a completely skipped required workflow can leave a protected pull request waiting for a required status.

Manual Playwright UAT and post-deployment reports are retained for 3 days instead of 14 days. These workflows remain manual and therefore have no recurring runner cost when not invoked.

## Billing hard-stop requirement

Repository workflow cadence can reduce usage but cannot guarantee account-level billing by itself because other repositories, manual workflow runs, CI activity, or future workflows can also consume metered Actions usage.

If the GitHub account must never incur Actions overage, configure a GitHub Actions budget with the platform option to stop usage when the budget limit is reached. Keep this billing control outside the repository; never store payment or billing credentials in workflow files.

## Safety boundaries retained

Phase 16J does not:

- weaken production environment secret isolation;
- deploy frontend or backend services automatically;
- run production Prisma migrations from scheduled jobs;
- restore a database automatically;
- auto-charge subscription renewals;
- mark unpaid invoices as paid;
- enable browser mutation UAT on a schedule.

Manual release gate, post-deployment verification and production UAT workflows remain available when explicitly required.

---

# Phase 16K — GitHub Actions Node 24 Runtime Modernization

## Goal

Remove the GitHub Actions Node.js 20 deprecation warnings without changing the POS application's supported Node.js runtime, production schedules, environments, or business behavior.

## What changed

All repository workflows now use current Node 24-capable GitHub-maintained JavaScript actions:

- `actions/checkout@v6`
- `actions/setup-node@v6`
- `actions/upload-artifact@v6` where Playwright reports are uploaded

The application/test runtime remains explicitly pinned to Node.js 22 through `setup-node`. The action implementation runtime and the project's Node.js runtime are separate concerns.

Every checkout also sets `persist-credentials: false` because none of these workflows performs an authenticated Git push after checkout. This reduces the lifetime of repository credentials available to later steps.

The lightweight scheduled endpoint-health job explicitly sets `package-manager-cache: false`; it does not install dependencies and therefore does not need setup-node's automatic package-manager caching behavior.

## Unchanged safeguards

- Production backup remains once daily in free-plan mode.
- Production subscription reconciliation remains once daily.
- Production payment reminders remain once daily.
- Endpoint health monitoring remains four times daily.
- Protected GitHub environment names and required secrets are unchanged.
- Backup creation/read-back verification and recovery-readiness enforcement are unchanged.
- Production workflows still refuse unsafe branch execution where previously enforced.
- Node.js used to execute this project remains version 22.
- No deploy, migration, restore, payment collection, or new application business-data mutation was added by this phase.

## Operational result

GitHub-hosted runners no longer need to force the old `checkout@v4` / `setup-node@v4` Node.js 20 action runtimes onto Node.js 24. Manual and scheduled workflow behavior otherwise remains the same.

---

# Production Health Monitoring

The backend provides separate probes for process liveness and application readiness.

## Endpoints

- `GET /api/health` — backward-compatible lightweight process check.
- `GET /api/health/live` — public liveness probe. Returns `200` while the Node process is responding.
- `GET /api/health/ready` — public readiness probe. Returns `200` only when the database is reachable and required Cloudinary configuration is present; otherwise returns `503`.
- `GET /api/health/details` — authenticated operational details requiring `settings.health.view`.

All health responses use `Cache-Control: no-store` and never return database URLs, JWT secrets, Cloudinary keys or Cloudinary secrets.

## Render configuration

Set the service health-check path to:

```text
/api/health/ready
```

The liveness path is useful for an external uptime monitor:

```text
/api/health/live
```

## Environment variables

```env
SERVICE_NAME=zensoft-pos-api
APP_VERSION=
HEALTH_CHECK_TIMEOUT_MS=5000
```

`APP_VERSION` is optional. Render supplies `RENDER_GIT_COMMIT`, which is exposed only as a shortened release identifier. `CLOUDINARY_REQUIRED=true` makes missing Cloudinary credentials fail readiness; when it is false, media storage is reported as optional and does not block readiness.

## Expected responses

A ready service returns HTTP `200` with `data.status` set to `ready`. A database timeout, database connection failure or missing required Cloudinary configuration returns HTTP `503` with `data.status` set to `not-ready`.

## Backup recovery readiness is a separate operational check

`/api/health/ready` intentionally checks service dependencies required to receive traffic. It does not fail the web service only because a scheduled backup is due or unverified.

Backup disaster-recovery readiness is checked separately with:

```bash
cd backend
npm run backup:recovery:check
npm run backup:recovery:verify
npm run release:ready
```

Authorized users can also view company-specific recovery readiness in **Settings → System Settings → Backup Settings**. This separation prevents a stale backup from causing an application availability outage while still allowing release automation to block a production release until recovery readiness is restored.

## Phase 16F scheduled production operations monitor

Phase 16F adds an ongoing GitHub Actions monitor after the one-time Phase 16E post-deployment verification:

```text
Actions → POS Production Operations Monitor
```

The workflow uses the dedicated `production-monitoring` GitHub environment. In free-plan mode it checks backend liveness/readiness and frontend reachability every 6 hours. Scheduled recovery-readiness duplication is removed because the daily production backup workflow already performs stored read-back verification and readiness enforcement; a manual monitor run can still request the read-only recovery check.

Configure:

```text
Environment variables:
  PRODUCTION_FRONTEND_URL
  PRODUCTION_BACKEND_URL

Environment secret:
  DATABASE_URL
```

Scheduled monitoring should not require a human approval on every run, so the `production-monitoring` environment should not use required reviewers. Keep it restricted to trusted production branches and use a read-only database role for the recovery-readiness checker when available.

See `PRODUCTION_OPERATIONS.md` for schedule, safety boundaries and failure handling.
