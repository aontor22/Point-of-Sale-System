BEGIN;
ALTER TABLE "UserNotification" ADD COLUMN "category" TEXT NOT NULL DEFAULT 'legacy';
CREATE INDEX "UserNotification_companyId_category_createdAt_idx" ON "UserNotification"("companyId", "category", "createdAt");
-- Unknown historical records are retained, never inferred from mutable title/link text.
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'notifications', 'view', 'notifications.view', 'Master access to optional notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'read', 'notifications.read', 'Mark a personal notification read', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'read-all', 'notifications.read-all', 'Mark visible personal notifications read', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'delete', 'notifications.delete', 'Delete visible personal notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'dismiss', 'notifications.dismiss', 'Dismiss visible shared notices privately', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'send-self', 'notifications.send-self', 'Create own categorized notice', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'send-others', 'notifications.send-others', 'Send categorized notice to same-company user', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'legacy.view', 'notifications.legacy.view', 'Review unclassified legacy notices (protected company owner / platform only)', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'general.view', 'notifications.general.view', 'View General notices notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'announcements.view', 'notifications.announcements.view', 'View Company announcements notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'sales.view', 'notifications.sales.view', 'View Sales notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'pos.view', 'notifications.pos.view', 'View POS notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'sales-returns.view', 'notifications.sales-returns.view', 'View Sales returns notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'low-stock.view', 'notifications.low-stock.view', 'View Low stock notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'expiry.view', 'notifications.expiry.view', 'View Expired and expiring batches notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'stock-transfer.view', 'notifications.stock-transfer.view', 'View Stock transfers notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'stock-adjustment.view', 'notifications.stock-adjustment.view', 'View Stock adjustments notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'purchase.view', 'notifications.purchase.view', 'View Purchases notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'purchase-returns.view', 'notifications.purchase-returns.view', 'View Purchase returns notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'suppliers.view', 'notifications.suppliers.view', 'View Supplier alerts notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'payments.view', 'notifications.payments.view', 'View Overdue invoice payments notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'bank-transfer.view', 'notifications.bank-transfer.view', 'View Bank transfers notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'accounting.view', 'notifications.accounting.view', 'View Accounting notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'financial.view', 'notifications.financial.view', 'View Financial alerts notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'employees.view', 'notifications.employees.view', 'View Employees notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'attendance.view', 'notifications.attendance.view', 'View Attendance notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'leaves.view', 'notifications.leaves.view', 'View Leaves notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'overtime.view', 'notifications.overtime.view', 'View Overtime notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'payroll.view', 'notifications.payroll.view', 'View Payroll notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'audit.view', 'notifications.audit.view', 'View Audit notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'backup.view', 'notifications.backup.view', 'View Backup notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'users.view', 'notifications.users.view', 'View User management notifications', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'notifications', 'roles.view', 'notifications.roles.view', 'View Role changes notifications', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
-- Preserve full protected company-admin roles only; no automatic grants to custom roles.
WITH inserted AS (
 INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
 SELECT gen_random_uuid()::text, r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
 WHERE r."companyId" IS NOT NULL AND r."isSystem" = true AND r."slug" = 'admin'
 AND p."module" = 'notifications'
 ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
SELECT count(*) FROM inserted;
-- All prior sessions predate the optional notification policy. Force one re-login.
UPDATE "User" SET "authVersion" = "authVersion" + 1;
ALTER TABLE "UserNotification" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "UserNotification" FROM PUBLIC;
DO $$ DECLARE role_name TEXT; BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE "UserNotification" FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
COMMIT;
