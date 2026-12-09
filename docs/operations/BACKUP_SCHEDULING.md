# Automated Backup Scheduling

This update activates the existing **System Settings → Backup Settings** preferences without changing the Prisma schema.

## What it does

- Reads `autoBackup`, `backupFrequency`, and `backupRetentionDays` from `AppSetting` for each company.
- Supports Hourly, Daily, Weekly, and Monthly schedules.
- Reuses the same verified Version 2 company-backup payload used by manual downloads.
- Stores scheduled backups in the company's Cloudinary `backups` folder as `raw` assets with the `authenticated` delivery type.
- Records successful and failed runs in `AuditLog` using action `scheduled_export`.
- Deletes authenticated raw assets after the configured retention period and marks their history entries as `EXPIRED`.
- Shows stored scheduled backups in the existing Backup History UI.
- Generates permission-protected, short-lived download links for stored scheduled backups.
- Keeps manual browser downloads unchanged.

The existing `backupEmail` value is preserved in backup metadata, but email delivery is not included in this phase.

## Required environment variables

Existing variables:

```env
DATABASE_URL=
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
CLOUDINARY_FOLDER_PREFIX=zensoft-pos
```

New optional controls:

```env
BACKUP_MAX_FILE_BYTES=26214400
BACKUP_UPLOAD_TIMEOUT_MS=120000
BACKUP_DOWNLOAD_URL_TTL_SECONDS=300
BACKUP_SCHEDULER_MAX_COMPANIES=25
```

## Local verification

From `backend`:

```bash
npm run backup:scheduled:dry-run
```

Limit the check to one company:

```bash
npm run backup:scheduled:dry-run -- --company-id=<COMPANY_ID>
```

Create the due backup:

```bash
npm run backup:scheduled -- --company-id=<COMPANY_ID>
```

Force an enabled company even if it is not yet due:

```bash
npm run backup:scheduled -- --company-id=<COMPANY_ID> --force
```

## Production scheduler options

### GitHub Actions — hosting-independent option

Phase 16G provides the repository workflow:

```text
Actions → POS Production Backup Automation
GitHub environment: production-backup
```

In the GitHub free-plan profile the workflow opens one automatic backup window per day at 02:07 UTC and executes the existing scheduler. Companies configured as `Daily` are guaranteed one scheduled backup per UTC calendar day, even when GitHub cron jitter means the current run occurs slightly earlier than the previous day's actual completion time. Weekly/Monthly companies are still skipped until their interval is due; an Hourly setting is capped by this daily infrastructure window unless a paid/self-hosted scheduler is used. A manual run can force a fresh enabled-company backup, then performs stored read-back verification and recovery-readiness enforcement.

Required `production-backup` environment secrets:

```text
DATABASE_URL
CLOUDINARY_CLOUD_NAME
CLOUDINARY_API_KEY
CLOUDINARY_API_SECRET
```

Optional environment variable when production does not use the default storage prefix:

```text
CLOUDINARY_FOLDER_PREFIX=zensoft-pos
```

This option does not depend on a web-service shell or provider cron feature. Scheduled GitHub workflows execute from the repository default branch, so keep the workflow merged there.

### Provider cron job — optional alternative

If the hosting plan provides a cron service, configure one runner using the same repository branch and environment variables as the backend. A typical command is:

```text
Root Directory: backend
Schedule: hourly
Command: npm run backup:scheduled
```

The script checks each company's saved frequency. `Daily` is due once per UTC calendar day; Hourly/Weekly/Monthly retain interval-based due checks. Companies that are not due are skipped.

Do not run the GitHub production backup workflow and a provider cron runner at the same time. Keep only one scheduled-backup runner active to avoid overlapping duplicate jobs.

## UI setup

Open:

```text
Settings → System Settings → Backup Settings
```

Then configure:

```text
Auto Backup: On
Backup Frequency: Hourly / Daily / Weekly / Monthly
Retention Days: 1–365
```

Save the settings before running the dry run.

## Storage path

Scheduled backups are placed below:

```text
zensoft-pos/companies/<company-id>/backups
```

They are not public assets. Downloads are created only after an authenticated user with `settings.backup.download` requests a temporary link from Backup History.

## No Prisma migration

This update reuses:

- `AppSetting` for schedule preferences.
- `AuditLog` for backup history and Cloudinary metadata.

No database migration is required.

## Recovery verification

A successful upload is not treated as proof that the stored file can be recovered later. Phase 16C adds read-back verification.

Check readiness without downloading stored files:

```bash
npm run backup:recovery:check
```

Read back and verify the latest stored backup for each active company:

```bash
npm run backup:recovery:verify
```

For one company:

```bash
npm run backup:recovery:verify -- --company-id=<COMPANY_ID>
```

The verifier records the result in the existing scheduled-backup `AuditLog.metadata.verification` object. No Prisma migration is required.

Optional verification timeout:

```env
BACKUP_VERIFY_TIMEOUT_MS=30000
```

For production release gating, run:

```bash
npm run release:ready
```

This combines backend preflight, migration status and backup recovery readiness. A release should not proceed while an active company's recovery state is `critical` or `not-configured`.
