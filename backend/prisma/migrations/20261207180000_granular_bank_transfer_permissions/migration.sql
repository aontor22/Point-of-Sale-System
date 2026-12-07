-- Preserve legacy bank/transfer API rights; exports require prior finance view and reports export. Legacy manage keys remain assigned.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'finance', 'bank.view', 'finance.bank.view', 'View bank accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank.create', 'finance.bank.create', 'Create bank accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank.update', 'finance.bank.update', 'Update bank accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank.delete', 'finance.bank.delete', 'Delete bank accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank.export', 'finance.bank.export', 'Export bank accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'transfer.view', 'finance.transfer.view', 'View money transfers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'transfer.create', 'finance.transfer.create', 'Create money transfers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'transfer.update', 'finance.transfer.update', 'Update money transfers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'transfer.delete', 'finance.transfer.delete', 'Delete money transfers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'transfer.export', 'finance.transfer.export', 'Export money transfers', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('finance.bank.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.bank.create', g.keys && ARRAY['finance.bank.manage','finance.*','finance.manage','*']),
    ('finance.bank.update', g.keys && ARRAY['finance.bank.manage','finance.*','finance.manage','*']),
    ('finance.bank.delete', g.keys && ARRAY['finance.bank.manage','finance.*','finance.manage','*']),
    ('finance.bank.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*']),
    ('finance.transfer.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('finance.transfer.create', g.keys && ARRAY['finance.transfer.manage','finance.*','finance.manage','*']),
    ('finance.transfer.update', g.keys && ARRAY['finance.transfer.manage','finance.*','finance.manage','*']),
    ('finance.transfer.delete', g.keys && ARRAY['finance.transfer.manage','finance.*','finance.manage','*']),
    ('finance.transfer.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'] AND g.keys && ARRAY['reports.export','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
