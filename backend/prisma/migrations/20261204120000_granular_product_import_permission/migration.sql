-- Preserve existing import access without making create a runtime import alias.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'products', 'import', 'products.import', 'Import products from Excel or CSV', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, rp."roleId", new_p."id"
  FROM "RolePermission" rp
  JOIN "Permission" old_p ON old_p."id" = rp."permissionId" AND old_p."key" = 'products.create'
  JOIN "Permission" new_p ON new_p."key" = 'products.import'
  ON CONFLICT ("roleId", "permissionId") DO NOTHING
  RETURNING "roleId"
)
UPDATE "User" u SET "authVersion" = u."authVersion" + 1
WHERE u."roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
