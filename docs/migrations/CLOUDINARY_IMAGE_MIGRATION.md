# Cloudinary Image Migration

This document consolidates the supported legacy Base64, external URL, user-avatar, and employee-photo Cloudinary migration procedures.

---

# Cloudinary Legacy Image Migration

This update moves existing Base64 images out of PostgreSQL and stores only Cloudinary URLs in the database.

Covered models:

- Product
- Customer
- Supplier
- Biller
- Warehouse
- Brand
- SubCategory

The script is dry-run by default. It changes data only when `--apply` is explicitly supplied.

## Recommended production sequence

1. Confirm the Phase 2 backend is live and new uploads already appear in Cloudinary.
2. Download a fresh company/database backup.
3. Run a dry-run in an environment that has the production `DATABASE_URL` and Cloudinary variables.
4. Migrate one product as a canary.
5. Verify its database `image` field and Cloudinary asset.
6. Run the full migration.
7. Run the dry-run again; it should report zero remaining Base64 images.

## Commands

From the `backend` directory:

```bash
npm run cloudinary:migrate-images:dry-run
```

Canary migration for one Product:

```bash
npm run cloudinary:migrate-images -- --models=product --max-records=1
```

All Phase 2 models:

```bash
npm run cloudinary:migrate-images
```

One company only:

```bash
npm run cloudinary:migrate-images -- --company-id=<COMPANY_UUID>
```

Selected models:

```bash
npm run cloudinary:migrate-images -- --models=product,brand,subcategory
```

## Safety behavior

- Only values beginning with `data:image/` are migrated.
- Existing HTTP/Cloudinary URLs are skipped.
- Cloudinary folders remain company-scoped.
- The database update succeeds only when the row still contains the exact Base64 value that was read.
- A new Cloudinary upload is deleted if the database update fails.
- Deterministic public IDs allow an interrupted run to reuse an existing asset.
- Every migrated or failed record is written to a JSONL log in `backend/migration-logs/`.

Do not commit migration logs or environment files.


## User and employee media

The migration model set includes `user` (`User.avatar`) and `employee` (`Employee.photo`). Use `--models=user,employee` to target only these records.

---

# Cloudinary external image URL phase

This phase makes image URLs managed instead of leaving the application dependent
on third-party websites.

## What changes

- New HTTP/HTTPS image URLs submitted to supported entity endpoints are imported
  into the company's Cloudinary folder before the database is updated.
- Existing URLs can be migrated with a dry-run-first script.
- URLs already hosted in the configured Cloudinary account are skipped.
- Uploaded image files continue to work exactly as before.

Supported entities:

- Product
- Customer
- Supplier
- Biller
- Warehouse
- Brand
- SubCategory

## Remote URL security

The importer:

- accepts only HTTP and HTTPS URLs on standard ports
- rejects URL credentials, localhost, private, link-local and reserved networks
- resolves and pins a public IP for each request
- validates every redirect and limits redirect count
- enforces request timeout and maximum image size
- validates both the response MIME type and image file signature
- leaves the database unchanged when download/upload fails
- rolls back a newly uploaded Cloudinary asset when database persistence fails

Optional environment settings:

```env
CLOUDINARY_REMOTE_IMAGE_TIMEOUT_MS=15000
CLOUDINARY_REMOTE_IMAGE_MAX_REDIRECTS=3
CLOUDINARY_MAX_IMAGE_BYTES=10485760
```

## Branch workflow

Apply and test this backend phase on `zensoft-pos-backend`, then cherry-pick the
same commit into `main`.

## Existing URL migration

Take and verify a fresh company backup first.

Dry run:

```bash
cd backend
npm run cloudinary:migrate-external-urls:dry-run -- --company-id="$COMPANY_ID"
```

One-record Product canary:

```bash
npm run cloudinary:migrate-external-urls -- \
  --company-id="$COMPANY_ID" \
  --models=product \
  --max-records=1
```

After checking Cloudinary, Supabase and the live UI, migrate model-by-model:

```bash
npm run cloudinary:migrate-external-urls -- --company-id="$COMPANY_ID" --models=product
npm run cloudinary:migrate-external-urls -- --company-id="$COMPANY_ID" --models=warehouse
npm run cloudinary:migrate-external-urls -- --company-id="$COMPANY_ID" --models=brand
npm run cloudinary:migrate-external-urls -- --company-id="$COMPANY_ID" --models=subcategory
npm run cloudinary:migrate-external-urls -- --company-id="$COMPANY_ID" --models=customer
npm run cloudinary:migrate-external-urls -- --company-id="$COMPANY_ID" --models=supplier
npm run cloudinary:migrate-external-urls -- --company-id="$COMPANY_ID" --models=biller
```

Final dry run should report `Pending found: 0`.

A failed third-party URL is not removed automatically. Its row remains unchanged
and the JSONL migration log records the entity ID, source hostname and error.


## User and employee media

The migration model set includes `user` (`User.avatar`) and `employee` (`Employee.photo`). Use `--models=user,employee` to target only these records.

---

# User Avatar & Employee Photo Cloudinary Completion

This patch completes runtime Cloudinary support for `User.avatar`, logged-in profile avatars, and `Employee.photo`.

## What it changes

- User create/update accepts `multipart/form-data` field `avatar`.
- Profile update accepts `multipart/form-data` field `avatar`.
- Employee create/update accepts `multipart/form-data` field `photo`.
- JSON `avatar`/`avatarUrl` and `photo`/`photoUrl` values are securely imported when they are public HTTP/HTTPS URLs.
- New Base64 image values are rejected instead of being stored in PostgreSQL.
- Replacing an image deletes the previous managed Cloudinary asset only after the database save succeeds.
- Failed database saves roll back newly uploaded assets.
- Deleting an employee also cleans up its managed Cloudinary photo.
- Frontend image selectors now send real files with `FormData`; they no longer convert new user/profile/employee images to Base64.
- Both one-time image migration scripts include users and employees.

## Cloudinary folders

```text
zensoft-pos/companies/<company-id>/users
zensoft-pos/companies/<company-id>/employees
```

Platform users without a company are scoped under a platform-user folder key.

## Database

No Prisma schema migration is required. Existing nullable string fields are reused:

- `User.avatar`
- `Employee.photo`

## Verification

```bash
node --check backend/src/modules/user/user.controller.js
node --check backend/src/modules/profile/profile.controller.js
node --check backend/src/modules/hrm/hrm.controller.js

node --test \
  backend/tests/critical/cloudinary-user-employee.contract.test.js \
  backend/tests/critical/cloudinary-storage.test.js \
  backend/tests/critical/cloudinary-entity-image.test.js \
  backend/tests/critical/cloudinary-remote-image.test.js \
  backend/tests/critical/api-docs-route-coverage.test.js
```

Then run the complete verification on `main`:

```bash
npm run ci:verify
```

## Optional final data checks

```bash
npm --prefix backend run cloudinary:migrate-images:dry-run -- --models=user,employee --company-id=<company-id>
npm --prefix backend run cloudinary:migrate-external-urls:dry-run -- --models=user,employee --company-id=<company-id>
```
