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
