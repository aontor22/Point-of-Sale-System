-- Preserve existing effective CRUD grants; do not create runtime aliases.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'purchases', 'orders.view', 'purchases.orders.view', 'View purchase orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'orders.create', 'purchases.orders.create', 'Create purchase orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'orders.update', 'purchases.orders.update', 'Update purchase orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'orders.delete', 'purchases.orders.delete', 'Delete purchase orders', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'returns.view', 'purchases.returns.view', 'View purchase returns', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'returns.create', 'purchases.returns.create', 'Create purchase returns', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'returns.update', 'purchases.returns.update', 'Update purchase returns', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'returns.delete', 'purchases.returns.delete', 'Delete purchase returns', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'purchases', 'returns.complete', 'purchases.returns.complete', 'Complete purchase returns', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

WITH mapping(old_key, new_key) AS (VALUES
    ('purchases.view', 'purchases.orders.view'),
    ('purchases.create', 'purchases.orders.create'),
    ('purchases.update', 'purchases.orders.update'),
    ('purchases.delete', 'purchases.orders.delete'),
    ('purchases.view', 'purchases.returns.view'),
    ('purchases.create', 'purchases.returns.create'),
    ('purchases.update', 'purchases.returns.update'),
    ('purchases.delete', 'purchases.returns.delete'),
    ('purchases.update', 'purchases.returns.complete')
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, rp."roleId", new_p."id"
  FROM mapping m
  JOIN "Permission" old_p ON old_p."key" = m.old_key
  JOIN "RolePermission" rp ON rp."permissionId" = old_p."id"
  JOIN "Permission" new_p ON new_p."key" = m.new_key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING
  RETURNING "roleId"
)
UPDATE "User" u SET "authVersion" = u."authVersion" + 1
WHERE u."roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
