-- Preserve legacy action grants; no cross-action expansion.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'promo', 'coupons.view', 'promo.coupons.view', 'View coupons', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'coupons.create', 'promo.coupons.create', 'Create coupons', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'coupons.update', 'promo.coupons.update', 'Update coupons', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'coupons.delete', 'promo.coupons.delete', 'Delete coupons', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'gift-cards.view', 'promo.gift-cards.view', 'View gift cards', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'gift-cards.create', 'promo.gift-cards.create', 'Create gift cards', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'gift-cards.update', 'promo.gift-cards.update', 'Update gift cards', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'gift-cards.delete', 'promo.gift-cards.delete', 'Delete gift cards', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'discounts.view', 'promo.discounts.view', 'View discounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'discounts.create', 'promo.discounts.create', 'Create discounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'discounts.update', 'promo.discounts.update', 'Update discounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'promo', 'discounts.delete', 'promo.discounts.delete', 'Delete discounts', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId" GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g CROSS JOIN LATERAL (VALUES
    ('promo.coupons.view', g.keys && ARRAY['promo.view','promo.*','promo.manage','*']),
    ('promo.coupons.create', g.keys && ARRAY['promo.create','promo.*','promo.manage','*']),
    ('promo.coupons.update', g.keys && ARRAY['promo.update','promo.*','promo.manage','*']),
    ('promo.coupons.delete', g.keys && ARRAY['promo.delete','promo.*','promo.manage','*']),
    ('promo.gift-cards.view', g.keys && ARRAY['promo.view','promo.*','promo.manage','*']),
    ('promo.gift-cards.create', g.keys && ARRAY['promo.create','promo.*','promo.manage','*']),
    ('promo.gift-cards.update', g.keys && ARRAY['promo.update','promo.*','promo.manage','*']),
    ('promo.gift-cards.delete', g.keys && ARRAY['promo.delete','promo.*','promo.manage','*']),
    ('promo.discounts.view', g.keys && ARRAY['promo.view','promo.*','promo.manage','*']),
    ('promo.discounts.create', g.keys && ARRAY['promo.create','promo.*','promo.manage','*']),
    ('promo.discounts.update', g.keys && ARRAY['promo.update','promo.*','promo.manage','*']),
    ('promo.discounts.delete', g.keys && ARRAY['promo.delete','promo.*','promo.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
