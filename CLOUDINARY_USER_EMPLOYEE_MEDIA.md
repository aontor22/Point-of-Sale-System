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
