# Cloudinary Phase 1 — Core Setup

This phase only installs and validates the shared Cloudinary storage layer. Existing product/customer/etc. controllers are not switched yet, so current uploads will continue using their existing behavior until Phase 2 is applied.

## 1. Copy files
Extract this ZIP into the project root and overwrite matching files.

## 2. Install backend dependency
```bash
npm --prefix backend install
```

## 3. Render environment variables
Keep the credentials already configured and add:

```env
CLOUDINARY_FOLDER_PREFIX=zensoft-pos
CLOUDINARY_REQUIRED=true
CLOUDINARY_MAX_IMAGE_BYTES=10485760
CLOUDINARY_UPLOAD_TIMEOUT_MS=60000
```

Never expose `CLOUDINARY_API_SECRET` in frontend variables or commit it to Git.

## 4. Verify
```bash
npm run check:project
npm run test:backend
npm run build
```

Or run all three:

```bash
npm run ci:verify
```

## 5. Deploy
Commit and push. Render must restart the backend so the new dependency and environment configuration are loaded. No Prisma migration is required.
