-- Preserve legacy backup rights without granting unrelated settings access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'settings', 'backup.view', 'settings.backup.view', 'View backup configuration', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'backup.update', 'settings.backup.update', 'Update backup configuration', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'backup.history', 'settings.backup.history', 'View backup history and recovery readiness', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'backup.export', 'settings.backup.export', 'Export a manual company backup', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'backup.download', 'settings.backup.download', 'Download a stored backup', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'backup.verify', 'settings.backup.verify', 'Verify backup integrity', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'backup.preview', 'settings.backup.preview', 'Preview backup restore compatibility', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId" GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g CROSS JOIN LATERAL (VALUES
    ('settings.backup.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.backup.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.backup.history', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.backup.export', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.backup.download', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.backup.verify', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('settings.backup.preview', g.keys && ARRAY['settings.update','settings.*','settings.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
