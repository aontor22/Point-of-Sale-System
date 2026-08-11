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
