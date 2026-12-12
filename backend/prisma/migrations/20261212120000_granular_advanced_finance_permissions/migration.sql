-- Add advanced finance permissions without removing or widening legacy grants.
-- Existing finance-wide wildcards/manage continue through existing matcher.
-- Add only grants already implied by exact historical action keys.
BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'finance', 'cash-registers.view', 'finance.cash-registers.view', 'View cash registers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-registers.create', 'finance.cash-registers.create', 'Create cash registers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-registers.update', 'finance.cash-registers.update', 'Update cash registers', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-sessions.view', 'finance.cash-sessions.view', 'View cash sessions', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-sessions.open', 'finance.cash-sessions.open', 'Open cash sessions', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-sessions.movement', 'finance.cash-sessions.movement', 'Record cash movements', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'cash-sessions.close', 'finance.cash-sessions.close', 'Close cash sessions', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'daily-closings.view', 'finance.daily-closings.view', 'View daily closings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank-transactions.view', 'finance.bank-transactions.view', 'View bank activity', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'journal-entries.view', 'finance.journal-entries.view', 'View journal entries', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'journal-entries.create', 'finance.journal-entries.create', 'Create draft journals', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'journal-entries.post', 'finance.journal-entries.post', 'Post draft journals', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'journal-entries.void', 'finance.journal-entries.void', 'Void journal entries', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'accounts.view', 'finance.accounts.view', 'View chart of accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'accounts.create', 'finance.accounts.create', 'Create chart accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'accounts.update', 'finance.accounts.update', 'Update chart accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fiscal-periods.view', 'finance.fiscal-periods.view', 'View fiscal periods', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fiscal-periods.create', 'finance.fiscal-periods.create', 'Create fiscal periods', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fiscal-periods.close', 'finance.fiscal-periods.close', 'Close fiscal periods', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fiscal-periods.reopen', 'finance.fiscal-periods.reopen', 'Reopen fiscal periods', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fiscal-periods.lock', 'finance.fiscal-periods.lock', 'Lock fiscal periods', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'accounting.sync', 'finance.accounting.sync', 'Synchronize accounting postings', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'tax-codes.view', 'finance.tax-codes.view', 'View tax codes', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'tax-codes.create', 'finance.tax-codes.create', 'Create tax codes', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'tax-codes.update', 'finance.tax-codes.update', 'Update tax codes', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'tax-summary.view', 'finance.tax-summary.view', 'View tax summary', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'tax-adjustments.create', 'finance.tax-adjustments.create', 'Create tax adjustments', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'tax-accounting.sync', 'finance.tax-accounting.sync', 'Synchronize tax accounting', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank-reconciliations.view', 'finance.bank-reconciliations.view', 'View bank reconciliations', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank-reconciliations.create', 'finance.bank-reconciliations.create', 'Create bank reconciliations', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank-reconciliations.auto-match', 'finance.bank-reconciliations.auto-match', 'Auto-match reconciliation lines', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank-reconciliations.match', 'finance.bank-reconciliations.match', 'Match reconciliation lines', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'bank-reconciliations.complete', 'finance.bank-reconciliations.complete', 'Complete bank reconciliations', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fixed-assets.view', 'finance.fixed-assets.view', 'View fixed assets', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fixed-assets.create', 'finance.fixed-assets.create', 'Create fixed assets', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fixed-assets.depreciate', 'finance.fixed-assets.depreciate', 'Post asset depreciation', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'fixed-assets.dispose', 'finance.fixed-assets.dispose', 'Dispose of fixed assets', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'budgets.view', 'finance.budgets.view', 'View budgets and budget variance', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'budgets.create', 'finance.budgets.create', 'Create budgets', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'budgets.update', 'finance.budgets.update', 'Update budgets', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'budgets.approve', 'finance.budgets.approve', 'Approve budgets', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'payroll-accounting.view', 'finance.payroll-accounting.view', 'View payroll accounting', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'payroll-accounting.accrue', 'finance.payroll-accounting.accrue', 'Accrue payroll', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'finance', 'payroll-accounting.pay', 'finance.payroll-accounting.pay', 'Pay payroll', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

-- Independent action groups; retain explicit module-wide manage and wildcard grants.
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'roles', 'create', 'roles.create', 'Create roles', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'roles', 'update', 'roles.update', 'Update roles', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'roles', 'delete', 'roles.delete', 'Delete roles', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'roles', 'clone', 'roles.clone', 'Clone roles', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'roles', 'assign', 'roles.assign', 'Assign roles and account types', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'sales', 'return', 'sales.return', 'Return or exchange sales', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'sales', 'status.update', 'sales.status.update', 'Update safe sale status', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'overtime.decide', 'hrm.overtime.decide', 'Decide attendance overtime', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'overtime.apply', 'hrm.overtime.apply', 'Quote and apply payroll overtime', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'overtime.correction.request', 'hrm.overtime.correction.request', 'Request overtime correction', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'overtime.correction.review', 'hrm.overtime.correction.review', 'Review overtime correction', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'hrm', 'overtime.correction.apply', 'hrm.overtime.correction.apply', 'Apply approved overtime correction', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'users', 'status.activate', 'users.status.activate', 'Activate user accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'users', 'status.deactivate', 'users.status.deactivate', 'Suspend or deactivate user accounts', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'users', 'deletion-requests.view', 'users.deletion-requests.view', 'View account deletion requests', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'users', 'deletion-requests.create', 'users.deletion-requests.create', 'Create account deletion requests', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'users', 'deletion-requests.review', 'users.deletion-requests.review', 'Review account deletion requests', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'users', 'deletion-requests.delete', 'users.deletion-requests.delete', 'Remove account deletion requests', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

WITH mapping(old_key,new_key) AS (VALUES
  ('users.update', 'users.status.activate'),
  ('users.delete', 'users.status.deactivate'),
  ('users.view', 'users.deletion-requests.view'),
  ('users.delete', 'users.deletion-requests.create'),
  ('users.delete', 'users.deletion-requests.review'),
  ('users.delete', 'users.deletion-requests.delete'),
  ('sales.update', 'sales.return'),
  ('sales.update', 'sales.status.update'),
  ('finance.view', 'finance.cash-registers.view'),
  ('finance.create', 'finance.cash-registers.create'),
  ('finance.update', 'finance.cash-registers.update'),
  ('finance.view', 'finance.cash-sessions.view'),
  ('finance.create', 'finance.cash-sessions.open'),
  ('finance.create', 'finance.cash-sessions.movement'),
  ('finance.update', 'finance.cash-sessions.close'),
  ('finance.view', 'finance.daily-closings.view'),
  ('finance.view', 'finance.bank-transactions.view'),
  ('finance.view', 'finance.journal-entries.view'),
  ('finance.create', 'finance.journal-entries.create'),
  ('finance.update', 'finance.journal-entries.post'),
  ('finance.update', 'finance.journal-entries.void'),
  ('finance.view', 'finance.accounts.view'),
  ('finance.create', 'finance.accounts.create'),
  ('finance.update', 'finance.accounts.update'),
  ('finance.view', 'finance.fiscal-periods.view'),
  ('finance.create', 'finance.fiscal-periods.create'),
  ('finance.update', 'finance.fiscal-periods.close'),
  ('finance.update', 'finance.fiscal-periods.reopen'),
  ('finance.update', 'finance.fiscal-periods.lock'),
  ('finance.update', 'finance.accounting.sync'),
  ('finance.view', 'finance.tax-codes.view'),
  ('finance.create', 'finance.tax-codes.create'),
  ('finance.update', 'finance.tax-codes.update'),
  ('finance.view', 'finance.tax-summary.view'),
  ('finance.create', 'finance.tax-adjustments.create'),
  ('finance.update', 'finance.tax-accounting.sync'),
  ('finance.view', 'finance.bank-reconciliations.view'),
  ('finance.bank.manage', 'finance.bank-reconciliations.create'),
  ('finance.bank.manage', 'finance.bank-reconciliations.auto-match'),
  ('finance.bank.manage', 'finance.bank-reconciliations.match'),
  ('finance.bank.manage', 'finance.bank-reconciliations.complete'),
  ('finance.view', 'finance.fixed-assets.view'),
  ('finance.create', 'finance.fixed-assets.create'),
  ('finance.update', 'finance.fixed-assets.depreciate'),
  ('finance.update', 'finance.fixed-assets.dispose'),
  ('finance.view', 'finance.budgets.view'),
  ('finance.create', 'finance.budgets.create'),
  ('finance.update', 'finance.budgets.update'),
  ('finance.update', 'finance.budgets.approve'),
  ('finance.view', 'finance.payroll-accounting.view'),
  ('finance.update', 'finance.payroll-accounting.accrue'),
  ('finance.update', 'finance.payroll-accounting.pay')
), desired AS (
  SELECT DISTINCT rp."roleId", target."id" AS permission_id
  FROM mapping m
  JOIN "Permission" old ON old."key" = m.old_key
  JOIN "RolePermission" rp ON rp."permissionId" = old."id"
  JOIN "Permission" target ON target."key" = m.new_key
  UNION
  SELECT rp."roleId", target."id" AS permission_id
  FROM "RolePermission" rp JOIN "Permission" old ON old."id" = rp."permissionId"
  CROSS JOIN "Permission" target
  WHERE old."key" = 'hrm.attendance.manage'
    AND target."key" IN ('hrm.overtime.decide', 'hrm.overtime.apply', 'hrm.overtime.correction.request', 'hrm.overtime.correction.review', 'hrm.overtime.correction.apply')
    AND EXISTS (SELECT 1 FROM "RolePermission" other JOIN "Permission" p ON p."id"=other."permissionId" WHERE other."roleId"=rp."roleId" AND p."key"='hrm.payroll.manage')
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, "roleId", permission_id FROM desired
  ON CONFLICT ("roleId", "permissionId") DO NOTHING
  RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1
WHERE "roleId" IN (SELECT "roleId" FROM inserted);
COMMIT;
