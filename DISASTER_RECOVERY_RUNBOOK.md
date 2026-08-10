# Disaster Recovery Runbook

This runbook covers the recovery controls implemented in the repository. It intentionally separates **backup verification** from **data restoration**.

## What the application can verify automatically

The application can:

- create company-scoped Version 2 JSON backups;
- store scheduled backups as authenticated Cloudinary raw assets;
- verify SHA-256 integrity and declared record counts;
- reject backups containing unexpected password fields;
- verify that a stored backup can be downloaded again from storage;
- compare the downloaded file checksum with the checksum recorded when the scheduled backup was created;
- report whether the latest stored backup is current and recovery-ready.

The application does **not** automatically overwrite production business data from a JSON backup. The existing restore flow is deliberately read-only (`Preview Restore`). A real recovery must be performed in an isolated recovery environment first, then promoted only after validation.

## Recovery readiness commands

From `backend`:

```bash
npm run backup:recovery:check
```

Read back and verify the latest stored backup for each active company:

```bash
npm run backup:recovery:verify
```

Limit either command to one company:

```bash
npm run backup:recovery:verify -- --company-id=<COMPANY_ID>
```

Production release gate:

```bash
npm run release:ready
```

`release:ready` fails when migrations are not current or when any checked active company is not recovery-ready.

## Recovery readiness states

- `healthy` — scheduled backup enabled, latest stored backup is current, and read-back verification passed.
- `attention` — a stored backup exists but verification is missing, or the next scheduled run is due.
- `critical` — no stored backup exists, the latest stored backup is stale, or verification failed.
- `not-configured` — scheduled backup is disabled.
- `inactive` — the company is inactive/archived and is not considered ready for normal production operation.

## Recommended production recovery drill

1. Confirm the target company and incident scope.
2. Put the affected application/company into maintenance mode before any destructive recovery work.
3. Record the current release commit and database state.
4. Run:

```bash
cd backend
npm run verify:migrations
npm run backup:recovery:check -- --company-id=<COMPANY_ID>
npm run backup:recovery:verify -- --company-id=<COMPANY_ID>
```

5. Download the verified backup from **Settings → System Settings → Backup Settings**.
6. Use **Preview Restore** against the downloaded file. The preview must report `canRestore: true` with a valid checksum and no record-count mismatch.
7. Restore/reconstruct data only in an isolated recovery database/environment first. Do not test destructive recovery against the live database.
8. Validate users, inventory, sales, purchases, stock, finance, HRM, manufacturing and settings against the backup record counts.
9. Run backend preflight, migrations status, project integrity and browser UAT against the recovery environment.
10. Only after validation, perform the production cutover using the hosting/database provider's approved restore/cutover procedure.
11. After cutover, rotate credentials if the incident involved credential exposure and run a fresh scheduled backup plus read-back verification.
12. Record the incident, release, recovery source backup ID and validation results in the operational incident record.

## Stored backup verification

A stored scheduled backup can be verified from the Backup Settings UI by selecting **Verify** or **Verify Latest Stored Backup**. Verification:

- reads the object back from authenticated storage;
- enforces the configured size limit;
- enforces a bounded network timeout;
- validates JSON, format, version and company ownership;
- validates the file's SHA-256 checksum;
- validates record counts;
- checks for unexpected password/password-hash fields;
- compares the file checksum with the checksum recorded in the scheduled-backup AuditLog entry;
- records `verified` or `failed` metadata on that backup history record.

## Environment variables

```env
BACKUP_MAX_FILE_BYTES=26214400
BACKUP_UPLOAD_TIMEOUT_MS=120000
BACKUP_DOWNLOAD_URL_TTL_SECONDS=300
BACKUP_VERIFY_TIMEOUT_MS=30000
BACKUP_SCHEDULER_MAX_COMPANIES=25
BACKUP_RECOVERY_MAX_COMPANIES=250
```

## Important limitation

A successful backup verification proves that the stored file is readable and passes application-level compatibility checks. It does not by itself prove a provider-level PostgreSQL point-in-time restore. Provider/database disaster-recovery capabilities must be tested separately in a non-production recovery environment.
