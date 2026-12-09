-- Preserve legacy SMTP rights without granting unrelated settings access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'settings', 'email.view', 'settings.email.view', 'View SMTP configuration', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'email.update', 'settings.email.update', 'Update SMTP configuration', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'email.test', 'settings.email.test', 'Test saved SMTP configuration', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId" GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g CROSS JOIN LATERAL (VALUES
    ('settings.email.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.email.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.email.test', g.keys && ARRAY['settings.update','settings.*','settings.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
