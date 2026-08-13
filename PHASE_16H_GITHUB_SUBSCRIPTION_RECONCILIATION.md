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
