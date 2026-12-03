-- One-time attendance mutation compatibility backfill. Do not rerun after role edits.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt")
VALUES
  (gen_random_uuid()::text, 'hrm', 'attendance.create', 'hrm.attendance.create', 'Create HRM attendance', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'attendance.update', 'hrm.attendance.update', 'Update HRM attendance', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'attendance.delete', 'hrm.attendance.delete', 'Delete HRM attendance', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

WITH mapping(old_key, new_key) AS (VALUES
  ('hrm.attendance.manage', 'hrm.attendance.create'),
  ('hrm.attendance.manage', 'hrm.attendance.update'),
  ('hrm.attendance.manage', 'hrm.attendance.delete')
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, rp."roleId", new_p."id"
  FROM mapping m
  JOIN "Permission" old_p ON old_p."key" = m.old_key
  JOIN "RolePermission" rp ON rp."permissionId" = old_p."id"
  JOIN "Permission" new_p ON new_p."key" = m.new_key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING
  RETURNING "roleId"
)
UPDATE "User" u SET "authVersion" = u."authVersion" + 1
WHERE u."roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
