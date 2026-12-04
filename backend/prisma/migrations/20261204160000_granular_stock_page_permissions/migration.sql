-- Split stock page rights without changing existing product or inventory permissions.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'stock', 'manage.view', 'stock.manage.view', 'View Manage Stock', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'manage.update', 'stock.manage.update', 'Update stock and product details through Manage Stock', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'manage.export', 'stock.manage.export', 'Export Manage Stock data', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'batches.view', 'stock.batches.view', 'View stock batches', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'batches.create', 'stock.batches.create', 'Create or increment stock batches', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'batches.update', 'stock.batches.update', 'Update stock batches', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'batches.delete', 'stock.batches.delete', 'Archive stock batches', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('stock.manage.view', g.keys && ARRAY['stock.view','stock.*','stock.manage','*']),
    ('stock.manage.update', g.keys && ARRAY['products.update','products.*','products.manage','*']),
    ('stock.manage.export', g.keys && ARRAY['stock.view','stock.*','stock.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('stock.batches.view', g.keys && ARRAY['stock.view','stock.*','stock.manage','*']),
    ('stock.batches.create', g.keys && ARRAY['stock.adjust','stock.*','stock.manage','*']),
    ('stock.batches.update', g.keys && ARRAY['stock.adjust','stock.*','stock.manage','*']),
    ('stock.batches.delete', g.keys && ARRAY['stock.delete','stock.*','stock.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
