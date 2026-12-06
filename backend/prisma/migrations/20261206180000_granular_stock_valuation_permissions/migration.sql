-- Preserve equivalent legacy valuation API rights without changing inventory or audit records.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'stock', 'valuation.view', 'stock.valuation.view', 'View stock valuation and category filters', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'stock', 'valuation.revalue', 'stock.valuation.revalue', 'Revalue inventory cost with audit history', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('stock.valuation.view', g.keys && ARRAY['stock.view','stock.*','stock.manage','*']),
    ('stock.valuation.revalue', g.keys && ARRAY['stock.adjust','stock.*','stock.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
