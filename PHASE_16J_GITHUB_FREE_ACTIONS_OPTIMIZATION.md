# Phase 16J — GitHub Free Actions Optimization

Phase 16J reduces recurring GitHub-hosted Actions usage while preserving the production backup, health, subscription, reminder, release and UAT safety boundaries introduced in Phases 16D–16I.

## Free-plan recurring schedule

All cron schedules are UTC:

```text
02:07              POS Production Backup Automation       daily
02:27              POS Production Subscription Reconciliation daily
02:47              POS Production Payment Reminders       daily
03:17,09:17,
15:17,21:17        POS Production Operations Monitor      every 6 hours
```

This produces seven recurring workflow starts per day instead of the previous hourly backup + hourly monitor + hourly subscription schedules.

## Backup trade-off

The free-plan backup infrastructure window runs once per day. `Daily` companies are guaranteed one successful scheduled backup per UTC calendar day; the scheduler does not require the GitHub run to occur after the exact previous completion time + 24 hours. Weekly/Monthly settings still use their normal due intervals.

A company configured for `Hourly` cannot receive true hourly automatic backups from this zero-cost GitHub-hosted profile. Use the manual force action for an immediate backup, or use a paid/self-hosted scheduler when hourly recovery points are a business requirement.

Every successful automatic or manual backup cycle still performs:

```bash
npm run backup:recovery:verify
npm run backup:recovery:check -- --require-ready
```

## Monitoring optimization

Endpoint health remains read-only and runs four times per day. The health script uses Node built-ins only, so the workflow no longer runs `npm ci` for frontend dependencies.

The previous scheduled recovery-readiness job is removed because Phase 16G already verifies the stored backup and enforces recovery readiness every automatic backup cycle. A manual Phase 16F run can still request the read-only recovery-readiness check.

## Subscription and payment optimization

Subscription reconciliation runs once daily at 02:27 UTC. This may delay an expiry/grace transition by less than one day compared with the former hourly runner, but keeps the existing lifecycle logic unchanged and does not auto-charge or invent paid renewals.

Payment reminders remain daily and move to 02:47 UTC so they run after subscription reconciliation. Existing 24-hour in-app deduplication and optional tenant-admin email behavior are unchanged.

## CI and artifact optimization

`POS Project CI` remains event-driven and keeps its existing `cancel-in-progress: true` behavior so obsolete runs for the same ref are cancelled without weakening required branch checks. Phase 16J intentionally does not add workflow-level path filters because a completely skipped required workflow can leave a protected pull request waiting for a required status.

Manual Playwright UAT and post-deployment reports are retained for 3 days instead of 14 days. These workflows remain manual and therefore have no recurring runner cost when not invoked.

## Billing hard-stop requirement

Repository workflow cadence can reduce usage but cannot guarantee account-level billing by itself because other repositories, manual workflow runs, CI activity, or future workflows can also consume metered Actions usage.

If the GitHub account must never incur Actions overage, configure a GitHub Actions budget with the platform option to stop usage when the budget limit is reached. Keep this billing control outside the repository; never store payment or billing credentials in workflow files.

## Safety boundaries retained

Phase 16J does not:

- weaken production environment secret isolation;
- deploy frontend or backend services automatically;
- run production Prisma migrations from scheduled jobs;
- restore a database automatically;
- auto-charge subscription renewals;
- mark unpaid invoices as paid;
- enable browser mutation UAT on a schedule.

Manual release gate, post-deployment verification and production UAT workflows remain available when explicitly required.
