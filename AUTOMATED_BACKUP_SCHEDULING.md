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

## Render Cron Job

Create a separate Render Cron Job using the same repository branch and environment variables as the backend.

Recommended configuration:

```text
Branch: zensoft-pos-backend
Root Directory: backend
Schedule: 0 * * * *
Command: npm run backup:scheduled
```

Run the Cron Job hourly. The script itself checks each company's saved frequency and skips companies that are not due.

Do not run multiple scheduled-backup jobs with overlapping schedules.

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

They are not public assets. Downloads are created only after an authenticated user with `settings.update` requests a temporary link from Backup History.

## No Prisma migration

This update reuses:

- `AppSetting` for schedule preferences.
- `AuditLog` for backup history and Cloudinary metadata.

No database migration is required.
