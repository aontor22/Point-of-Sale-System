-- Preserve legacy finance transaction rights; export requires the prior view and export grants.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'finance', 'expenses.view', 'finance.expenses.view', 'View expense records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'expenses.create', 'finance.expenses.create', 'Create expense records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'expenses.update', 'finance.expenses.update', 'Update expense records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'expenses.delete', 'finance.expenses.delete', 'Delete expense records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'expenses.export', 'finance.expenses.export', 'Export expense records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'income.view', 'finance.income.view', 'View income records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'income.create', 'finance.income.create', 'Create income records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'income.update', 'finance.income.update', 'Update income records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'income.delete', 'finance.income.delete', 'Delete income records', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'income.export', 'finance.income.export', 'Export income records', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('finance.expenses.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.expenses.create', g.keys && ARRAY['finance.create','finance.*','finance.manage','*']),
    ('finance.expenses.update', g.keys && ARRAY['finance.update','finance.*','finance.manage','*']),
    ('finance.expenses.delete', g.keys && ARRAY['finance.delete','finance.*','finance.manage','*']),
    ('finance.expenses.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*']),
    ('finance.income.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.income.create', g.keys && ARRAY['finance.create','finance.*','finance.manage','*']),
    ('finance.income.update', g.keys && ARRAY['finance.update','finance.*','finance.manage','*']),
    ('finance.income.delete', g.keys && ARRAY['finance.delete','finance.*','finance.manage','*']),
    ('finance.income.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
