# Phase 16N-A — Frontend Stability & Lint Hardening

## Goal

Reduce the existing frontend lint-warning backlog without changing API contracts, routes, permissions, database behavior, or page-level business workflows. The focus is stale React closures, dead code, and development-only Fast Refresh false positives from intentional co-exports.

## Changes

- Converted effect-driven data loaders to `useCallback` where their query inputs are reactive.
- Stabilized POS scanner callbacks so camera/session effects do not depend on stale parent callbacks.
- Removed incomplete memo dependencies from sidebar, revenue chart, HRM, purchase-return, reports, stock, audit, and role-management flows.
- Moved static purchase status/payment option definitions out of the purchase hook render path.
- Removed unused imports, state/destructures, calculations, and obsolete eslint-disable comments.
- Fixed the Sales report range picker so both start and end dates are actually stored.
- Kept `react-refresh/only-export-components` enabled. Known intentional helper/config exports are explicitly allow-listed instead of disabling the rule globally.

## Non-goals

- No backend API behavior changes.
- No Prisma schema or migration changes.
- No route or permission changes.
- No visual redesign.
- No bundle-size optimization in this sub-phase; that is reserved for Phase 16N-B.

## Verification

Run from the repository root:

```bash
npm run lint
npm run check:project
npm run security:check
npm run check:e2e-routes
npm run build
node --test backend/tests/critical/phase16n-frontend-stability.contract.test.js
npm --prefix backend test
npm --prefix backend run preflight
```

Expected lint target: zero errors and zero warnings.
