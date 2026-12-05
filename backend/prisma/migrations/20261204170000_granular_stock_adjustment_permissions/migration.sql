-- Split stock adjustment rights while preserving the exact existing backend access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'stock', 'adjustments.view', 'stock.adjustments.view', 'View stock adjustments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'adjustments.create', 'stock.adjustments.create', 'Create stock adjustments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'adjustments.update', 'stock.adjustments.update', 'Update stock adjustments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'adjustments.delete', 'stock.adjustments.delete', 'Reverse and delete stock adjustments', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('stock.adjustments.view', g.keys && ARRAY['stock.view','stock.*','stock.manage','*']),
    ('stock.adjustments.create', g.keys && ARRAY['stock.adjust','stock.*','stock.manage','*']),
    ('stock.adjustments.update', g.keys && ARRAY['stock.adjust','stock.*','stock.manage','*']),
    ('stock.adjustments.delete', g.keys && ARRAY['stock.delete','stock.*','stock.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
