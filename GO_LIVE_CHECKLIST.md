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

Confirm only one instance of each required job is active:

```text
Hourly backup scheduler:      npm run backup:scheduled
Hourly subscription reconcile: npm run subscriptions:reconcile
```

A separate daily or pre-release recovery verification may run:

```text
npm run backup:recovery:verify
```

Avoid overlapping duplicate jobs for the same purpose.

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

The monitor checks deployed endpoint health hourly and backup recovery readiness daily. It is monitoring-only: no deployment, migration, stored-file verification, restore or business-data mutation is performed. The `production-monitoring` environment should not require manual reviewers, otherwise scheduled runs will wait for approval. See `PHASE_16F_PRODUCTION_OPERATIONS_MONITORING.md`.

## 11. Release completion

- [ ] Backend health remains ready after warm-up.
- [ ] Frontend deployment is healthy.
- [ ] Playwright read-only production UAT passes.
- [ ] Fresh scheduled backup is created after the release if the migration materially changed data/schema.
- [ ] Fresh stored backup read-back verification passes.
- [ ] Release commit IDs and verification results are recorded.
