# Production Go-Live Checklist

Use this checklist before a production release or major migration.

## 1. Source and release

- [ ] Working tree is clean.
- [ ] Correct frontend branch is `main`.
- [ ] Correct backend branch is `zensoft-pos-backend`.
- [ ] Release commit IDs are recorded.
- [ ] No `.env`, auth state, Playwright reports, `node_modules` or other generated secrets/artifacts are committed.

## 2. Frontend verification

From the repository root:

```bash
npm ci
npm run lint -- --quiet
npm run check:project
npm run security:check
npm run build
npm run test:e2e
```

Expected production UAT baseline: all non-mutation tests pass; lifecycle mutation UAT remains opt-in unless an approved QA database is used.

## 3. Backend verification

```bash
cd backend
npm ci
npm run prisma:generate
npm test
npm run preflight
npm run verify:migrations
```

## 4. Backup and disaster-recovery gate

Scheduled backup must be enabled for each active production company that is expected to be recovery-ready.

```bash
npm run backup:scheduled:dry-run
npm run backup:recovery:check
npm run backup:recovery:verify
npm run release:ready
```

Do not continue if `release:ready` exits non-zero. Resolve missing, stale or failed backup verification first.

### GitHub production release gate

Phase 16D also provides a manual GitHub Actions gate:

```text
Actions → POS Production Release Gate → Run workflow
```

The workflow uses the protected `production` GitHub environment, verifies the latest stored backup by default, and runs the same `npm run release:ready` gate. A green workflow is release approval evidence only; it does not deploy either service. See `PHASE_16D_CI_RELEASE_GATE.md` for required environment secrets and protection settings.

## 5. Backend deployment

Render configuration:

```text
Root Directory: backend
Build Command: npm ci && npm run safe:deploy
Start Command: npm start
Health Check Path: /api/health/ready
```

Confirm the build uses the direct database connection for migrations and the application opens its HTTP port immediately on startup.

After deploy:

```text
GET /api/health/live  -> 200
GET /api/health/ready -> 200
```

## 6. Frontend deployment

Deploy the `main` branch only after backend readiness is healthy. Confirm direct SPA refresh works on protected routes such as:

```text
/super-admin/companies
/super-admin/reports
/settings/system/backup
```

## 7. Production smoke test

- [ ] Login/logout works.
- [ ] Super Admin dashboard loads.
- [ ] Companies page loads without 5xx.
- [ ] Subscriptions and reports load.
- [ ] Products, stock, purchases, sales/POS, finance and HRM open successfully.
- [ ] Settings → Backup Settings shows Recovery Readiness.
- [ ] Latest stored backup verification passes.
- [ ] No unexpected browser console errors or API 5xx responses.

## 8. Scheduled jobs

For production backup scheduling, Phase 16G provides the hosting-independent GitHub Actions runner:

```text
GitHub environment: production-backup
Actions → POS Production Backup Automation
```

Required environment secrets:

```text
DATABASE_URL
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

The free-plan workflow opens one automatic backup window daily at `02:07 UTC`. `npm run backup:scheduled` still skips companies that are not due; Daily/Weekly/Monthly settings remain naturally supported. A company configured for Hourly receives at most the daily GitHub-hosted backup window in this zero-cost profile. Manual runs default to a forced fresh enabled-company backup and then run stored read-back verification plus recovery-readiness enforcement.

If another hosting/provider scheduler is configured for `npm run backup:scheduled`, disable one of the two schedulers. Never run duplicate overlapping production backup runners.

Subscription lifecycle reconciliation is automated separately by Phase 16H:

```text
GitHub environment: production-subscriptions
Actions → POS Production Subscription Reconciliation
```

Required environment secret:

```text
DATABASE_URL
```

The free-plan workflow runs once daily at `02:27 UTC`, refuses non-default-branch production runs, and executes the existing `npm run subscriptions:reconcile` command. It may expire/cancel subscriptions, create `Renewal Due` records, and revoke affected tenant sessions according to the existing lifecycle rules; it never auto-charges or invents a paid renewal. Do not configure a second automatic subscription scheduler. See `PHASE_16H_GITHUB_SUBSCRIPTION_RECONCILIATION.md`.

Overdue invoice payment reminders are automated separately by Phase 16I:

```text
GitHub environment: production-payment-reminders
Environment secret: DATABASE_URL
Actions → POS Production Payment Reminders
```

The workflow runs once daily at `02:47 UTC` and executes the existing `npm run payments:remind -- --max-companies=100` command. It may create deduplicated in-app warning notifications and send tenant-admin reminder email when that tenant has valid SMTP/recipient settings. It never collects payment or changes invoice balances. Do not configure a second automatic payment-reminder scheduler. See `PHASE_16I_GITHUB_PAYMENT_REMINDER_AUTOMATION.md`.

## 9. Rollback readiness

Before release, record:

- previous known-good frontend commit;
- previous known-good backend commit;
- database migration state;
- latest verified stored backup ID and timestamp;
- hosting deployment IDs where available.

Application code can be rolled back to the previous known-good commit. Database schema rollback must not be improvised with destructive SQL; use a tested forward-fix or provider-approved database restore strategy appropriate to the incident.

### Post-deployment production verification

After both services are deployed, Phase 16E provides a protected read-only verification workflow:

```text
Actions → POS Post-Deployment Verification → Run workflow
```

Provide the deployed frontend and backend URLs. The workflow checks backend liveness/readiness, frontend reachability, the E2E route catalog and the existing read-only Playwright production UAT. Mutation UAT is forced off. See `PHASE_16E_POST_DEPLOY_VERIFICATION.md`.

## 10. Ongoing production monitoring

After go-live, configure the Phase 16F scheduled monitor:

```text
GitHub environment: production-monitoring
Actions → POS Production Operations Monitor
```

Required environment values:

```text
PRODUCTION_FRONTEND_URL
PRODUCTION_BACKEND_URL
DATABASE_URL (secret)
```

The free-plan monitor checks deployed endpoint health every 6 hours. Scheduled recovery-readiness duplication is removed because the daily Phase 16G backup workflow already creates/verifies the backup and enforces recovery readiness. Manual monitoring can still include a read-only recovery-readiness check. No deployment, migration, restore or business-data mutation is performed. The `production-monitoring` environment should not require manual reviewers, otherwise scheduled runs will wait for approval. See `PHASE_16F_PRODUCTION_OPERATIONS_MONITORING.md`.

When recovery readiness fails because the latest backup is stale or unverified, use Phase 16G instead of trying to run a shell on the production web service:

```text
GitHub environment: production-backup
Actions → POS Production Backup Automation → Run workflow
```

Leave `force_backup` enabled for an explicit fresh-backup remediation. The workflow creates the backup, verifies the stored file, and enforces recovery readiness. See `PHASE_16G_GITHUB_PRODUCTION_BACKUP_AUTOMATION.md`.

## 10A. GitHub Free Actions cost profile

Phase 16J reduces recurring GitHub-hosted runner usage without removing the production safeguards:

```text
02:07 UTC          production backup (daily)
02:27 UTC          subscription reconciliation (daily)
02:47 UTC          payment reminders (daily)
03:17/09:17/15:17/21:17 UTC  endpoint health (4x/day)
```

The scheduled health job no longer installs frontend dependencies. CI keeps `cancel-in-progress: true` so obsolete same-ref runs are cancelled without weakening required branch checks, and Playwright artifact retention is reduced to 3 days. Manual release/UAT/post-deploy workflows remain manual and therefore consume no recurring minutes when not run.

Repository workflow optimization cannot enforce account billing by itself. Configure a GitHub Actions hard budget with **Stop usage when budget limit is reached** if the account must never incur metered overage. See `PHASE_16J_GITHUB_FREE_ACTIONS_OPTIMIZATION.md`.

## 11. Release completion

- [ ] Backend health remains ready after warm-up.
- [ ] Frontend deployment is healthy.
- [ ] Playwright read-only production UAT passes.
- [ ] Fresh scheduled backup is created after the release if the migration materially changed data/schema.
- [ ] Fresh stored backup read-back verification passes.
- [ ] Release commit IDs and verification results are recorded.

## 10B. GitHub Actions runtime maintenance

Phase 16K upgrades GitHub-maintained JavaScript actions to Node 24-capable majors so production and CI runs do not depend on deprecated Node.js 20 action runtimes. The POS application itself remains pinned to Node.js 22 in workflows. Checkout credentials are not persisted after checkout because repository workflows do not push commits. See `PHASE_16K_GITHUB_ACTIONS_NODE24_RUNTIME_MODERNIZATION.md`.
