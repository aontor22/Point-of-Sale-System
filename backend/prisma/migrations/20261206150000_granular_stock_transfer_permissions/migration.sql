-- Split stock transfer rights while preserving the exact existing backend access.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'stock', 'transfers.view', 'stock.transfers.view', 'View stock transfers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'transfers.create', 'stock.transfers.create', 'Create stock transfers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'transfers.export', 'stock.transfers.export', 'Export stock transfers', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('stock.transfers.view', g.keys && ARRAY['stock.view','stock.*','stock.manage','*']),
    ('stock.transfers.create', g.keys && ARRAY['stock.transfer','stock.*','stock.manage','*']),
    ('stock.transfers.export', 'stock.transfer' = ANY(g.keys) AND 'reports.export' = ANY(g.keys) AND g.keys && ARRAY['stock.view','stock.*','stock.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
