-- Preserve existing finance viewers' ledger view, CSV and print rights.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'ledgers', 'customer.view', 'ledgers.customer.view', 'View customer ledger statements', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'customer.export', 'ledgers.customer.export', 'Export and print customer ledger statements', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'supplier.view', 'ledgers.supplier.view', 'View supplier ledger statements', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'supplier.export', 'ledgers.supplier.export', 'Export and print supplier ledger statements', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('ledgers.customer.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('ledgers.customer.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('ledgers.supplier.view', g.keys && ARRAY['finance.view','finance.*','finance.manage','*']),
    ('ledgers.supplier.export', g.keys && ARRAY['finance.view','finance.*','finance.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
