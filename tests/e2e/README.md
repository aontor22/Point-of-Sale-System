# Phase 16A browser UAT

The suite is intentionally split into read-only coverage and an opt-in mutation test.

Required for authenticated tests:

- `E2E_BASE_URL`
- `E2E_SUPERADMIN_EMAIL`
- `E2E_SUPERADMIN_PASSWORD`

The mutation test is skipped unless `E2E_MUTATIONS=1`. Run it only against an approved QA/UAT database because it creates, suspends, reactivates and soft-archives a temporary company.

Install Chromium after the locked project dependencies are installed with `npm ci`:

```bash
npm run e2e:install
```

Run public-only smoke tests:

```bash
E2E_BASE_URL=https://your-frontend.example.com npm run test:e2e:public
```

Run the full read-only authenticated UAT:

```bash
E2E_BASE_URL=https://your-frontend.example.com \
E2E_SUPERADMIN_EMAIL=... \
E2E_SUPERADMIN_PASSWORD=... \
npm run test:e2e
```

Opt-in lifecycle mutation UAT:

```bash
E2E_MUTATIONS=1 npm run test:e2e
```

The browser suite fails on render crashes, 5xx API responses, unexpected console/page errors, authentication redirects, subscription redirects for Super Admin, and access-denied pages. Every registered protected page in `App.jsx` is represented by the route catalog and checked by `npm run check:project`.

## Phase 16E post-deployment gate

The manual `POS Post-Deployment Verification` GitHub Actions workflow runs the same production browser suite after checking backend liveness/readiness and frontend reachability. It forces `E2E_MUTATIONS=0`, so lifecycle mutation coverage remains opt-in and is never part of the production post-deploy gate.
