-- Preserve existing product review access without making view a runtime review alias.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'products', 'expired.view', 'products.expired.view', 'View expired products', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'products', 'low-stock.view', 'products.low-stock.view', 'View low stock products', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, rp."roleId", new_p."id"
  FROM "RolePermission" rp
  JOIN "Permission" old_p ON old_p."id" = rp."permissionId" AND old_p."key" = 'products.view'
  JOIN "Permission" new_p ON new_p."key" IN ('products.expired.view', 'products.low-stock.view')
  ON CONFLICT ("roleId", "permissionId") DO NOTHING
  RETURNING "roleId"
)
UPDATE "User" u SET "authVersion" = u."authVersion" + 1
WHERE u."roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
