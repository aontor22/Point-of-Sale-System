# Phase 16I — GitHub Production Payment Reminder Automation

Phase 16I schedules the existing overdue-invoice reminder runner with GitHub Actions so production reminders continue to operate when the hosting plan does not provide a free shell or cron service.

No new payment collection, invoice mutation, SMTP provider, or reminder policy is introduced. The workflow invokes the existing backend command:

```bash
npm run payments:remind -- --max-companies=100
```

## Workflow

`.github/workflows/production-payment-reminders.yml` provides:

- one scheduled run per day at `02:47 UTC`;
- a manual `Run workflow` trigger;
- concurrency protection so reminder cycles cannot overlap;
- a trusted-default-branch guard for scheduled and manual production runs;
- a dedicated `production-payment-reminders` GitHub environment;
- locked backend dependency installation and Prisma client generation;
- the existing payment reminder command;
- least-privilege repository permission (`contents: read`).

The daily schedule is deliberate. Existing in-app reminder notifications have a 1,440-minute deduplication window, while the optional tenant admin email is not independently deduplicated by the scheduler. Running this job once per day preserves the intended reminder cadence and avoids hourly email repetition.

## What the existing reminder runner does

For active companies, the existing scheduler:

- reads each tenant's `autoPaymentReminder`, sale-alert, push-notification, and admin-alert-email settings;
- finds completed or partially returned sales with an outstanding due amount and a due date earlier than the current time;
- creates warning notifications for eligible active tenant users, preferring ADMIN users when present;
- retains the existing 24-hour in-app notification deduplication;
- sends a tenant admin email only when a valid alert recipient is configured and the tenant SMTP settings are usable;
- logs email-send failures without inventing a successful email delivery.

It does **not** collect money, change an invoice balance, mark an invoice paid, alter subscription billing, deploy code, migrate the database, create/restore backups, or run browser mutation tests.

## Dedicated GitHub environment

Create a GitHub environment named:

```text
production-payment-reminders
```

Because the job is scheduled, do not require a human reviewer on this environment. Prefer restricting deployment branches/tags to the repository default production branch as an additional GitHub-side control; the workflow itself also refuses to run from a non-default branch.

Add this environment secret:

```text
DATABASE_URL
```

Use the same production PostgreSQL connection value used by the backend. Store the full value as an environment **secret**, not a variable.

No frontend URL, Cloudinary, JWT, or global SMTP secret is required by this workflow. Tenant SMTP configuration is already stored and resolved through the existing POS settings system.

## Schedule

The workflow uses:

```text
47 2 * * *
```

GitHub cron is UTC. The job runs once daily at 02:47 UTC, after the daily backup and subscription lifecycle jobs. It is also separated from the four-times-daily endpoint monitor.

## Manual verification

After configuring the environment:

```text
Actions → POS Production Payment Reminders → Run workflow
```

Select the repository default branch (`main`). A successful run should show these steps green:

```text
Enforce trusted default branch
Validate production payment-reminder secret
Install locked backend dependencies
Generate Prisma client
Run overdue-payment reminders
```

The runner prints JSON totals such as `companies`, `overdue`, `notified`, and `emailsSent`.

A successful workflow with `overdue: 0` is valid; it simply means no currently overdue invoice matched the enabled reminder policy.

## Safety and single-scheduler rule

Do not configure a second automatic scheduler for `npm run payments:remind` while this GitHub workflow is enabled. Manual runs remain available for operator verification, but there should be only one automatic production reminder scheduler.

The workflow is allowed to create notification records and, when tenant email settings permit, send reminder email. Those are the intended side effects of this phase. It is not a payment-processing workflow.

## Relationship to previous phases

- Phase 16C: disaster recovery and stored-backup verification foundation.
- Phase 16D: pre-release production gate.
- Phase 16E: post-deployment read-only verification.
- Phase 16F: ongoing production monitoring.
- Phase 16G: production backup creation and verification automation.
- Phase 16H: production subscription lifecycle reconciliation automation.
- Phase 16I: production overdue-payment reminder automation.

Together these phases remove the remaining dependency on paid Render shell/cron access for the covered operational jobs.
