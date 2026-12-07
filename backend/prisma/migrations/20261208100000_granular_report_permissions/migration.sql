-- Split tenant report permissions; keep existing IDs and legacy permissions for other modules.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'reports', 'sales.view', 'reports.sales.view', 'View sales report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'sales.export', 'reports.sales.export', 'Export sales report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'purchases.view', 'reports.purchases.view', 'View purchases report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'purchases.export', 'reports.purchases.export', 'Export purchases report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'inventory.view', 'reports.inventory.view', 'View inventory report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'inventory.export', 'reports.inventory.export', 'Export inventory report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'invoices.view', 'reports.invoices.view', 'View invoices report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'invoices.export', 'reports.invoices.export', 'Export invoices report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'suppliers.view', 'reports.suppliers.view', 'View suppliers report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'suppliers.export', 'reports.suppliers.export', 'Export suppliers report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'customers.view', 'reports.customers.view', 'View customers report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'customers.export', 'reports.customers.export', 'Export customers report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'products.view', 'reports.products.view', 'View products report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'products.export', 'reports.products.export', 'Export products report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'expenses.view', 'reports.expenses.view', 'View expenses report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'expenses.export', 'reports.expenses.export', 'Export expenses report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'incomes.view', 'reports.incomes.view', 'View incomes report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'incomes.export', 'reports.incomes.export', 'Export incomes report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'taxes.view', 'reports.taxes.view', 'View taxes report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'taxes.export', 'reports.taxes.export', 'Export taxes report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'profit-loss.view', 'reports.profit-loss.view', 'View profit loss report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'profit-loss.export', 'reports.profit-loss.export', 'Export profit loss report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'annual.view', 'reports.annual.view', 'View annual report', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'reports', 'annual.export', 'reports.annual.export', 'Export annual report', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId"
  GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g
  CROSS JOIN LATERAL (VALUES
    ('reports.sales.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.sales.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.purchases.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.purchases.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.inventory.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.inventory.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.invoices.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.invoices.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.suppliers.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.suppliers.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.customers.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.customers.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.products.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.products.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.expenses.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.expenses.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.incomes.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.incomes.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.taxes.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.taxes.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.profit-loss.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.profit-loss.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*']),
    ('reports.annual.view', g.keys && ARRAY['reports.view','reports.*','reports.manage','*']),
    ('reports.annual.export', g.keys && ARRAY['reports.view','reports.*','reports.manage','*'] AND g.keys && ARRAY['reports.export','reports.*','reports.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
