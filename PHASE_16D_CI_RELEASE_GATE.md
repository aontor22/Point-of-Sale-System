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
