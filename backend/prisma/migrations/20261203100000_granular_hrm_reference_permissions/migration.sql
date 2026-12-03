-- One-time compatibility backfill: preserve old CRUD authority for four resources.
-- Keep old keys for remaining HRM endpoints. Do not rerun after role edits.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt")
VALUES
  (gen_random_uuid()::text, 'hrm', 'departments.view', 'hrm.departments.view', 'View HRM departments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'departments.create', 'hrm.departments.create', 'Create HRM departments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'departments.update', 'hrm.departments.update', 'Update HRM departments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'departments.delete', 'hrm.departments.delete', 'Delete HRM departments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'designations.view', 'hrm.designations.view', 'View HRM designations', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'designations.create', 'hrm.designations.create', 'Create HRM designations', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'designations.update', 'hrm.designations.update', 'Update HRM designations', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'designations.delete', 'hrm.designations.delete', 'Delete HRM designations', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'shifts.view', 'hrm.shifts.view', 'View HRM shifts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'shifts.create', 'hrm.shifts.create', 'Create HRM shifts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'shifts.update', 'hrm.shifts.update', 'Update HRM shifts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'shifts.delete', 'hrm.shifts.delete', 'Delete HRM shifts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'holidays.view', 'hrm.holidays.view', 'View HRM holidays', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'holidays.create', 'hrm.holidays.create', 'Create HRM holidays', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'holidays.update', 'hrm.holidays.update', 'Update HRM holidays', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'holidays.delete', 'hrm.holidays.delete', 'Delete HRM holidays', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

WITH mapping(old_key, new_key) AS (VALUES
  ('hrm.view', 'hrm.departments.view'),
  ('hrm.create', 'hrm.departments.create'),
  ('hrm.update', 'hrm.departments.update'),
  ('hrm.delete', 'hrm.departments.delete'),
  ('hrm.view', 'hrm.designations.view'),
  ('hrm.create', 'hrm.designations.create'),
  ('hrm.update', 'hrm.designations.update'),
  ('hrm.delete', 'hrm.designations.delete'),
  ('hrm.view', 'hrm.shifts.view'),
  ('hrm.create', 'hrm.shifts.create'),
  ('hrm.update', 'hrm.shifts.update'),
  ('hrm.delete', 'hrm.shifts.delete'),
  ('hrm.view', 'hrm.holidays.view'),
  ('hrm.create', 'hrm.holidays.create'),
  ('hrm.update', 'hrm.holidays.update'),
  ('hrm.delete', 'hrm.holidays.delete')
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
