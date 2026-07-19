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
