-- Preserve legacy action grants without broadening unrelated settings access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'settings', 'general.view', 'settings.general.view', 'View general settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'general.update', 'settings.general.update', 'Update general settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'website.view', 'settings.website.view', 'View website settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'website.update', 'settings.website.update', 'Update website settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'app.view', 'settings.app.view', 'View app settings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'app.update', 'settings.app.update', 'Update app settings', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId" GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g CROSS JOIN LATERAL (VALUES
    ('settings.general.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.general.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.website.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.website.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.app.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.app.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
