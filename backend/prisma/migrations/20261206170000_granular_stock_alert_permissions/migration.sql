-- Preserve equivalent legacy alert API rights, without altering stock or notification records.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'stock', 'alerts.view', 'stock.alerts.view', 'View stock alert settings and location filters', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'alerts.update', 'stock.alerts.update', 'Update product stock alert thresholds', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'alerts.generate', 'stock.alerts.generate', 'Generate low-stock and expiry notifications', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('stock.alerts.view', g.keys && ARRAY['stock.view','stock.*','stock.manage','*']),
    ('stock.alerts.update', g.keys && ARRAY['stock.update','stock.*','stock.manage','*']),
    ('stock.alerts.generate', g.keys && ARRAY['stock.view','stock.*','stock.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
