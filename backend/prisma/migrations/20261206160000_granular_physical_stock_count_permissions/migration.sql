-- Split existing count operations without altering the inventory lifecycle.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'stock', 'count.create', 'stock.count.create', 'Create physical stock count snapshots', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'count.record', 'stock.count.record', 'Start and record physical stock counts (manual, scan and unexpected items)', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'count.submit', 'stock.count.submit', 'Submit physical stock counts for approval', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'count.cancel', 'stock.count.cancel', 'Cancel unposted physical stock counts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'count.reopen', 'stock.count.reopen', 'Return physical stock counts for correction', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'count.export', 'stock.count.export', 'Export physical stock count sheets', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('stock.count.create', g.keys && ARRAY['stock.count.manage','stock.*','stock.manage','*']),
    ('stock.count.record', g.keys && ARRAY['stock.count.manage','stock.*','stock.manage','*']),
    ('stock.count.submit', g.keys && ARRAY['stock.count.manage','stock.*','stock.manage','*']),
    ('stock.count.cancel', g.keys && ARRAY['stock.count.manage','stock.*','stock.manage','*']),
    ('stock.count.reopen', g.keys && ARRAY['stock.count.approve','stock.*','stock.manage','*']),
    ('stock.count.export', g.keys && ARRAY['stock.count.view','stock.*','stock.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
