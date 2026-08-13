# Production Health Monitoring

The backend provides separate probes for process liveness and application readiness.

## Endpoints

- `GET /api/health` — backward-compatible lightweight process check.
- `GET /api/health/live` — public liveness probe. Returns `200` while the Node process is responding.
- `GET /api/health/ready` — public readiness probe. Returns `200` only when the database is reachable and required Cloudinary configuration is present; otherwise returns `503`.
- `GET /api/health/details` — authenticated operational details requiring `settings.view`.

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

See `PHASE_16F_PRODUCTION_OPERATIONS_MONITORING.md` for schedule, safety boundaries and failure handling.
