-- Preserve existing phone scanner access; new roles can choose it independently.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt")
VALUES
  (gen_random_uuid()::text, 'pos', 'scanner.manage', 'pos.scanner.manage', 'Manage POS remote phone scanner pairing', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

WITH inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, rp."roleId", new_p."id"
  FROM "Permission" old_p
  JOIN "RolePermission" rp ON rp."permissionId" = old_p."id"
  JOIN "Permission" new_p ON new_p."key" = 'pos.scanner.manage'
  WHERE old_p."key" = 'pos.view'
  ON CONFLICT ("roleId", "permissionId") DO NOTHING
  RETURNING "roleId"
)
UPDATE "User" u SET "authVersion" = u."authVersion" + 1
WHERE u."roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
