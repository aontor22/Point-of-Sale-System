-- Preserve equivalent legacy manufacturing API rights without changing production or accounting records.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'manufacturing', 'bom.view', 'manufacturing.bom.view', 'View bill of material revisions', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'bom.create', 'manufacturing.bom.create', 'Create draft bills of material', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'bom.update', 'manufacturing.bom.update', 'Edit draft bills of material', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'bom.activate', 'manufacturing.bom.activate', 'Activate BOM revisions', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'bom.archive', 'manufacturing.bom.archive', 'Archive BOM revisions', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'bom.delete', 'manufacturing.bom.delete', 'Delete unused draft bills of material', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'order.view', 'manufacturing.order.view', 'View manufacturing orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'order.create', 'manufacturing.order.create', 'Create manufacturing orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'order.release', 'manufacturing.order.release', 'Release orders and plan materials', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'order.replan', 'manufacturing.order.replan', 'Replan remaining manufacturing materials', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'order.cancel', 'manufacturing.order.cancel', 'Cancel eligible manufacturing orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'order.delete', 'manufacturing.order.delete', 'Delete draft manufacturing orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'manufacturing', 'order.export', 'manufacturing.order.export', 'Export manufacturing material allocations', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('manufacturing.bom.view', g.keys && ARRAY['manufacturing.view','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.bom.create', g.keys && ARRAY['manufacturing.bom.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.bom.update', g.keys && ARRAY['manufacturing.bom.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.bom.activate', g.keys && ARRAY['manufacturing.bom.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.bom.archive', g.keys && ARRAY['manufacturing.bom.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.bom.delete', g.keys && ARRAY['manufacturing.bom.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.order.view', g.keys && ARRAY['manufacturing.view','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.order.create', g.keys && ARRAY['manufacturing.order.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.order.release', g.keys && ARRAY['manufacturing.order.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.order.replan', g.keys && ARRAY['manufacturing.order.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.order.cancel', g.keys && ARRAY['manufacturing.order.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.order.delete', g.keys && ARRAY['manufacturing.order.manage','manufacturing.*','manufacturing.manage','*']),
    ('manufacturing.order.export', g.keys && ARRAY['manufacturing.view','manufacturing.*','manufacturing.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
