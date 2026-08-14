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
