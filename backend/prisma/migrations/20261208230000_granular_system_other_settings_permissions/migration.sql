-- Preserve legacy action grants without broadening unrelated settings access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'settings', 'system.view', 'settings.system.view', 'View system settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'system.update', 'settings.system.update', 'Update system settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'other.view', 'settings.other.view', 'View other settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'other.update', 'settings.other.update', 'Update other settings', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId" GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g CROSS JOIN LATERAL (VALUES
    ('settings.system.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.system.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.other.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.other.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
