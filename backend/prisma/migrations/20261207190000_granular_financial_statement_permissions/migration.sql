-- Preserve existing statement access; export requires prior finance view and reports.export.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'finance', 'balance-sheet.view', 'finance.balance-sheet.view', 'View balance sheet', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'balance-sheet.export', 'finance.balance-sheet.export', 'Export balance sheet', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'trial-balance.view', 'finance.trial-balance.view', 'View trial balance', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'trial-balance.export', 'finance.trial-balance.export', 'Export trial balance', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-flow.view', 'finance.cash-flow.view', 'View cash flow', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-flow.export', 'finance.cash-flow.export', 'Export cash flow', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'account-statement.view', 'finance.account-statement.view', 'View account statement and general ledger', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'account-statement.export', 'finance.account-statement.export', 'Export account statement and general ledger', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'profit-loss.view', 'finance.profit-loss.view', 'View journal-backed profit and loss', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('finance.balance-sheet.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.balance-sheet.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*']),
    ('finance.trial-balance.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.trial-balance.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*']),
    ('finance.cash-flow.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.cash-flow.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*']),
    ('finance.account-statement.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.account-statement.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*']),
    ('finance.profit-loss.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
