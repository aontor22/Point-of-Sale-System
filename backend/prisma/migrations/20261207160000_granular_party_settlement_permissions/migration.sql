-- Preserve only previously authorized settlement actions; independent explicit write grants.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'ledgers', 'customer.receipt', 'ledgers.customer.receipt', 'Receive customer payment', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'customer.refund', 'ledgers.customer.refund', 'Refund customer advance or credit', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'customer.adjust', 'ledgers.customer.adjust', 'Adjust customer balance', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'supplier.payment', 'ledgers.supplier.payment', 'Pay supplier', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'supplier.refund', 'ledgers.supplier.refund', 'Receive supplier refund', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'ledgers', 'supplier.adjust', 'ledgers.supplier.adjust', 'Adjust supplier balance', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('ledgers.customer.receipt', g.keys && ARRAY['ledgers.customer.view','ledgers.*','ledgers.manage','*']),
    ('ledgers.customer.refund', g.keys && ARRAY['ledgers.customer.view','ledgers.*','ledgers.manage','*']),
    ('ledgers.customer.adjust', g.keys && ARRAY['ledgers.customer.view','ledgers.*','ledgers.manage','*']),
    ('ledgers.supplier.payment', g.keys && ARRAY['ledgers.supplier.view','ledgers.*','ledgers.manage','*']),
    ('ledgers.supplier.refund', g.keys && ARRAY['ledgers.supplier.view','ledgers.*','ledgers.manage','*']),
    ('ledgers.supplier.adjust', g.keys && ARRAY['ledgers.supplier.view','ledgers.*','ledgers.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed AND g.keys && ARRAY['finance.create','finance.*','finance.manage','*']
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
