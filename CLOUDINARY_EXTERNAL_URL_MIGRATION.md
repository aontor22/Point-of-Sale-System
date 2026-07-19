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
