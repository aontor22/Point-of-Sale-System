-- Zensoft POS role and permission seed
-- Run this once from Supabase SQL Editor after uploading Step 1 backend files.

BEGIN;

INSERT INTO "Permission" ("module", "action", "key", "description")
VALUES
  ('dashboard', 'view', 'dashboard.view', 'View dashboards'),
  ('superadmin', 'view', 'superadmin.view', 'View super admin area'),
  ('superadmin', 'manage', 'superadmin.manage', 'Manage super admin area'),

  ('users', 'view', 'users.view', 'View users'),
  ('users', 'create', 'users.create', 'Create users'),
  ('users', 'update', 'users.update', 'Update users'),
  ('users', 'delete', 'users.delete', 'Deactivate users'),

  ('roles', 'view', 'roles.view', 'View roles and permissions'),
  ('roles', 'manage', 'roles.manage', 'Manage roles and permissions'),

  ('products', 'view', 'products.view', 'View products'),
  ('products', 'create', 'products.create', 'Create products'),
  ('products', 'import', 'products.import', 'Import products from Excel or CSV'),
  ('products', 'export', 'products.export', 'Export product lists and expired products'),
  ('products', 'print.barcode', 'products.print.barcode', 'Print product barcodes'),
  ('products', 'print.qr', 'products.print.qr', 'Print product QR codes'),
  ('products', 'expired.view', 'products.expired.view', 'View expired products'),
  ('products', 'low-stock.view', 'products.low-stock.view', 'View low stock products'),
  ('products', 'update', 'products.update', 'Update products'),
  ('products', 'delete', 'products.delete', 'Delete products'),

  ('categories', 'view', 'categories.view', 'View categories'),
  ('categories', 'create', 'categories.create', 'Create categories'),
  ('categories', 'update', 'categories.update', 'Update categories'),
  ('categories', 'delete', 'categories.delete', 'Delete categories'),

  ('subCategories', 'view', 'subCategories.view', 'View sub categories'),
  ('subCategories', 'create', 'subCategories.create', 'Create sub categories'),
  ('subCategories', 'update', 'subCategories.update', 'Update sub categories'),
  ('subCategories', 'delete', 'subCategories.delete', 'Delete sub categories'),

  ('brands', 'view', 'brands.view', 'View brands'),
  ('brands', 'create', 'brands.create', 'Create brands'),
  ('brands', 'update', 'brands.update', 'Update brands'),
  ('brands', 'delete', 'brands.delete', 'Delete brands'),

  ('units', 'view', 'units.view', 'View units'),
  ('units', 'create', 'units.create', 'Create units'),
  ('units', 'update', 'units.update', 'Update units'),
  ('units', 'delete', 'units.delete', 'Delete units'),

  ('warranties', 'view', 'warranties.view', 'View warranties'),
  ('warranties', 'create', 'warranties.create', 'Create warranties'),
  ('warranties', 'update', 'warranties.update', 'Update warranties'),
  ('warranties', 'delete', 'warranties.delete', 'Delete warranties'),

  ('stores', 'view', 'stores.view', 'View stores'),
  ('stores', 'create', 'stores.create', 'Create stores'),
  ('stores', 'update', 'stores.update', 'Update stores'),
  ('stores', 'delete', 'stores.delete', 'Delete stores'),

  ('warehouses', 'view', 'warehouses.view', 'View warehouses'),
  ('warehouses', 'create', 'warehouses.create', 'Create warehouses'),
  ('warehouses', 'update', 'warehouses.update', 'Update warehouses'),
  ('warehouses', 'delete', 'warehouses.delete', 'Delete warehouses'),

  ('customers', 'view', 'customers.view', 'View customers'),
  ('customers', 'create', 'customers.create', 'Create customers'),
  ('customers', 'update', 'customers.update', 'Update customers'),
  ('customers', 'delete', 'customers.delete', 'Delete customers'),

  ('billers', 'view', 'billers.view', 'View billers'),
  ('billers', 'create', 'billers.create', 'Create billers'),
  ('billers', 'update', 'billers.update', 'Update billers'),
  ('billers', 'delete', 'billers.delete', 'Delete billers'),

  ('suppliers', 'view', 'suppliers.view', 'View suppliers'),
  ('suppliers', 'create', 'suppliers.create', 'Create suppliers'),
  ('suppliers', 'update', 'suppliers.update', 'Update suppliers'),
  ('suppliers', 'delete', 'suppliers.delete', 'Delete suppliers'),

  ('sales', 'view', 'sales.view', 'View sales'),
  ('sales', 'create', 'sales.create', 'Create sales'),
  ('sales', 'update', 'sales.update', 'Update sales'),
  ('sales', 'delete', 'sales.delete', 'Delete sales'),

  ('pos', 'view', 'pos.view', 'View POS'),
  ('pos', 'create', 'pos.create', 'Create POS orders'),
  ('pos', 'scanner.manage', 'pos.scanner.manage', 'Manage POS remote phone scanner pairing'),

  ('purchases', 'view', 'purchases.view', 'View purchases'),
  ('purchases', 'create', 'purchases.create', 'Create purchases'),
  ('purchases', 'update', 'purchases.update', 'Update purchases'),
  ('purchases', 'delete', 'purchases.delete', 'Delete purchases'),
  ('purchases', 'orders.view', 'purchases.orders.view', 'View purchase orders'),
  ('purchases', 'orders.create', 'purchases.orders.create', 'Create purchase orders'),
  ('purchases', 'orders.update', 'purchases.orders.update', 'Update purchase orders'),
  ('purchases', 'orders.delete', 'purchases.orders.delete', 'Delete purchase orders'),
  ('purchases', 'returns.view', 'purchases.returns.view', 'View purchase returns'),
  ('purchases', 'returns.create', 'purchases.returns.create', 'Create purchase returns'),
  ('purchases', 'returns.update', 'purchases.returns.update', 'Update purchase returns'),
  ('purchases', 'returns.delete', 'purchases.returns.delete', 'Delete purchase returns'),
  ('purchases', 'returns.complete', 'purchases.returns.complete', 'Complete purchase returns'),
  ('purchases', 'landed-cost.view', 'purchases.landed-cost.view', 'View landed cost allocations'),
  ('purchases', 'landed-cost.manage', 'purchases.landed-cost.manage', 'Create and edit draft landed costs'),
  ('purchases', 'landed-cost.post', 'purchases.landed-cost.post', 'Post landed costs to inventory and accounting'),

  ('stock', 'view', 'stock.view', 'View stock'),
  ('stock', 'valuation.view', 'stock.valuation.view', 'View stock valuation and category filters'),
  ('stock', 'valuation.revalue', 'stock.valuation.revalue', 'Revalue inventory cost with audit history'),
  ('stock', 'manage.view', 'stock.manage.view', 'View Manage Stock'),
  ('stock', 'manage.update', 'stock.manage.update', 'Update stock and product details through Manage Stock'),
  ('stock', 'manage.export', 'stock.manage.export', 'Export Manage Stock data'),
  ('stock', 'batches.view', 'stock.batches.view', 'View stock batches'),
  ('stock', 'batches.create', 'stock.batches.create', 'Create or increment stock batches'),
  ('stock', 'batches.update', 'stock.batches.update', 'Update stock batches'),
  ('stock', 'batches.delete', 'stock.batches.delete', 'Archive stock batches'),
  ('stock', 'adjustments.view', 'stock.adjustments.view', 'View stock adjustments'),
  ('stock', 'adjustments.create', 'stock.adjustments.create', 'Create stock adjustments'),
  ('stock', 'adjustments.update', 'stock.adjustments.update', 'Update stock adjustments'),
  ('stock', 'adjustments.delete', 'stock.adjustments.delete', 'Reverse and delete stock adjustments'),
  ('stock', 'update', 'stock.update', 'Update stock'),
  ('stock', 'alerts.view', 'stock.alerts.view', 'View stock alert settings and location filters'),
  ('stock', 'alerts.update', 'stock.alerts.update', 'Update product stock alert thresholds'),
  ('stock', 'alerts.generate', 'stock.alerts.generate', 'Generate low-stock and expiry notifications'),
  ('stock', 'adjust', 'stock.adjust', 'Adjust stock'),
  ('stock', 'transfer', 'stock.transfer', 'Transfer stock'),
  ('stock', 'transfers.view', 'stock.transfers.view', 'View stock transfers'),
  ('stock', 'transfers.create', 'stock.transfers.create', 'Create stock transfers'),
  ('stock', 'transfers.export', 'stock.transfers.export', 'Export stock transfers'),
  ('stock', 'delete', 'stock.delete', 'Delete stock records'),
  ('stock', 'count.view', 'stock.count.view', 'View physical stock counts'),
  ('stock', 'count.manage', 'stock.count.manage', 'Create and enter physical stock counts'),
  ('stock', 'count.approve', 'stock.count.approve', 'Approve or return physical stock counts'),
  ('stock', 'count.post', 'stock.count.post', 'Post approved physical stock count variances'),
  ('stock', 'count.create', 'stock.count.create', 'Create physical stock count snapshots'),
  ('stock', 'count.record', 'stock.count.record', 'Start and record physical stock counts (manual, scan and unexpected items)'),
  ('stock', 'count.submit', 'stock.count.submit', 'Submit physical stock counts for approval'),
  ('stock', 'count.cancel', 'stock.count.cancel', 'Cancel unposted physical stock counts'),
  ('stock', 'count.reopen', 'stock.count.reopen', 'Return physical stock counts for correction'),
  ('stock', 'count.export', 'stock.count.export', 'Export physical stock count sheets'),

  ('manufacturing', 'view', 'manufacturing.view', 'View bills of material and manufacturing orders'),
  ('manufacturing', 'bom.manage', 'manufacturing.bom.manage', 'Create and manage bill of material revisions'),
  ('manufacturing', 'order.manage', 'manufacturing.order.manage', 'Create, release and cancel manufacturing orders'),
  ('manufacturing', 'complete', 'manufacturing.complete', 'Complete manufacturing orders and post inventory'),
  ('manufacturing', 'reverse', 'manufacturing.reverse', 'Reverse the latest unchanged manufacturing production run'),
  ('manufacturing', 'bom.view', 'manufacturing.bom.view', 'View bill of material revisions'),
  ('manufacturing', 'bom.create', 'manufacturing.bom.create', 'Create draft bills of material'),
  ('manufacturing', 'bom.update', 'manufacturing.bom.update', 'Edit draft bills of material'),
  ('manufacturing', 'bom.activate', 'manufacturing.bom.activate', 'Activate BOM revisions'),
  ('manufacturing', 'bom.archive', 'manufacturing.bom.archive', 'Archive BOM revisions'),
  ('manufacturing', 'bom.delete', 'manufacturing.bom.delete', 'Delete unused draft bills of material'),
  ('manufacturing', 'order.view', 'manufacturing.order.view', 'View manufacturing orders'),
  ('manufacturing', 'order.create', 'manufacturing.order.create', 'Create manufacturing orders'),
  ('manufacturing', 'order.release', 'manufacturing.order.release', 'Release orders and plan materials'),
  ('manufacturing', 'order.replan', 'manufacturing.order.replan', 'Replan remaining manufacturing materials'),
  ('manufacturing', 'order.cancel', 'manufacturing.order.cancel', 'Cancel eligible manufacturing orders'),
  ('manufacturing', 'order.delete', 'manufacturing.order.delete', 'Delete draft manufacturing orders'),
  ('manufacturing', 'order.export', 'manufacturing.order.export', 'Export manufacturing material allocations'),

  ('reports', 'view', 'reports.view', 'View reports'),
  ('reports', 'export', 'reports.export', 'Export reports'),
  ('reports', 'sales.view', 'reports.sales.view', 'View sales report'),
  ('reports', 'sales.export', 'reports.sales.export', 'Export sales report'),
  ('reports', 'purchases.view', 'reports.purchases.view', 'View purchases report'),
  ('reports', 'purchases.export', 'reports.purchases.export', 'Export purchases report'),
  ('reports', 'inventory.view', 'reports.inventory.view', 'View inventory report'),
  ('reports', 'inventory.export', 'reports.inventory.export', 'Export inventory report'),
  ('reports', 'invoices.view', 'reports.invoices.view', 'View invoices report'),
  ('reports', 'invoices.export', 'reports.invoices.export', 'Export invoices report'),
  ('reports', 'suppliers.view', 'reports.suppliers.view', 'View suppliers report'),
  ('reports', 'suppliers.export', 'reports.suppliers.export', 'Export suppliers report'),
  ('reports', 'customers.view', 'reports.customers.view', 'View customers report'),
  ('reports', 'customers.export', 'reports.customers.export', 'Export customers report'),
  ('reports', 'products.view', 'reports.products.view', 'View products report'),
  ('reports', 'products.export', 'reports.products.export', 'Export products report'),
  ('reports', 'expenses.view', 'reports.expenses.view', 'View expenses report'),
  ('reports', 'expenses.export', 'reports.expenses.export', 'Export expenses report'),
  ('reports', 'incomes.view', 'reports.incomes.view', 'View incomes report'),
  ('reports', 'incomes.export', 'reports.incomes.export', 'Export incomes report'),
  ('reports', 'taxes.view', 'reports.taxes.view', 'View taxes report'),
  ('reports', 'taxes.export', 'reports.taxes.export', 'Export taxes report'),
  ('reports', 'profit-loss.view', 'reports.profit-loss.view', 'View profit loss report'),
  ('reports', 'profit-loss.export', 'reports.profit-loss.export', 'Export profit loss report'),
  ('reports', 'annual.view', 'reports.annual.view', 'View annual report'),
  ('reports', 'annual.export', 'reports.annual.export', 'Export annual report'),

  ('promo', 'view', 'promo.view', 'View promo module'),
  ('promo', 'create', 'promo.create', 'Create promo records'),
  ('promo', 'update', 'promo.update', 'Update promo records'),
  ('promo', 'delete', 'promo.delete', 'Delete promo records'),
  ('promo', 'coupons.view', 'promo.coupons.view', 'View coupons'),
  ('promo', 'coupons.create', 'promo.coupons.create', 'Create coupons'),
  ('promo', 'coupons.update', 'promo.coupons.update', 'Update coupons'),
  ('promo', 'coupons.delete', 'promo.coupons.delete', 'Delete coupons'),
  ('promo', 'gift-cards.view', 'promo.gift-cards.view', 'View gift cards'),
  ('promo', 'gift-cards.create', 'promo.gift-cards.create', 'Create gift cards'),
  ('promo', 'gift-cards.update', 'promo.gift-cards.update', 'Update gift cards'),
  ('promo', 'gift-cards.delete', 'promo.gift-cards.delete', 'Delete gift cards'),
  ('promo', 'discounts.view', 'promo.discounts.view', 'View discounts'),
  ('promo', 'discounts.create', 'promo.discounts.create', 'Create discounts'),
  ('promo', 'discounts.update', 'promo.discounts.update', 'Update discounts'),
  ('promo', 'discounts.delete', 'promo.discounts.delete', 'Delete discounts'),

  ('finance', 'view', 'finance.view', 'View finance module'),
  ('finance', 'expenses.view', 'finance.expenses.view', 'View expense records'),
  ('finance', 'expenses.create', 'finance.expenses.create', 'Create expense records'),
  ('finance', 'expenses.update', 'finance.expenses.update', 'Update expense records'),
  ('finance', 'expenses.delete', 'finance.expenses.delete', 'Delete expense records'),
  ('finance', 'expenses.export', 'finance.expenses.export', 'Export expense records'),
  ('finance', 'income.view', 'finance.income.view', 'View income records'),
  ('finance', 'income.create', 'finance.income.create', 'Create income records'),
  ('finance', 'income.update', 'finance.income.update', 'Update income records'),
  ('finance', 'income.delete', 'finance.income.delete', 'Delete income records'),
  ('finance', 'income.export', 'finance.income.export', 'Export income records'),
  ('ledgers', 'customer.view', 'ledgers.customer.view', 'View customer ledger statements'),
  ('ledgers', 'customer.export', 'ledgers.customer.export', 'Export and print customer ledger statements'),
  ('ledgers', 'supplier.view', 'ledgers.supplier.view', 'View supplier ledger statements'),
  ('ledgers', 'supplier.export', 'ledgers.supplier.export', 'Export and print supplier ledger statements'),
  ('ledgers', 'customer.receipt', 'ledgers.customer.receipt', 'Receive customer payment'),
  ('ledgers', 'customer.refund', 'ledgers.customer.refund', 'Refund customer advance or credit'),
  ('ledgers', 'customer.adjust', 'ledgers.customer.adjust', 'Adjust customer balance'),
  ('ledgers', 'supplier.payment', 'ledgers.supplier.payment', 'Pay supplier'),
  ('ledgers', 'supplier.refund', 'ledgers.supplier.refund', 'Receive supplier refund'),
  ('ledgers', 'supplier.adjust', 'ledgers.supplier.adjust', 'Adjust supplier balance'),
  ('finance', 'create', 'finance.create', 'Create finance records'),
  ('finance', 'update', 'finance.update', 'Update finance records'),
  ('finance', 'delete', 'finance.delete', 'Delete finance records'),
  ('finance', 'bank.manage', 'finance.bank.manage', 'Manage bank accounts'),
  ('finance', 'bank.view', 'finance.bank.view', 'View bank accounts'),
  ('finance', 'bank.create', 'finance.bank.create', 'Create bank accounts'),
  ('finance', 'bank.update', 'finance.bank.update', 'Update bank accounts'),
  ('finance', 'bank.delete', 'finance.bank.delete', 'Delete bank accounts'),
  ('finance', 'bank.export', 'finance.bank.export', 'Export bank accounts'),
  ('finance', 'transfer.view', 'finance.transfer.view', 'View money transfers'),
  ('finance', 'transfer.create', 'finance.transfer.create', 'Create money transfers'),
  ('finance', 'transfer.update', 'finance.transfer.update', 'Update money transfers'),
  ('finance', 'transfer.delete', 'finance.transfer.delete', 'Delete money transfers'),
  ('finance', 'transfer.export', 'finance.transfer.export', 'Export money transfers'),
  ('finance', 'transfer.manage', 'finance.transfer.manage', 'Manage money transfers'),
  ('finance', 'balance-sheet.view', 'finance.balance-sheet.view', 'View balance sheet'),
  ('finance', 'balance-sheet.export', 'finance.balance-sheet.export', 'Export balance sheet'),
  ('finance', 'trial-balance.view', 'finance.trial-balance.view', 'View trial balance'),
  ('finance', 'trial-balance.export', 'finance.trial-balance.export', 'Export trial balance'),
  ('finance', 'cash-flow.view', 'finance.cash-flow.view', 'View cash flow'),
  ('finance', 'cash-flow.export', 'finance.cash-flow.export', 'Export cash flow'),
  ('finance', 'account-statement.view', 'finance.account-statement.view', 'View account statement and general ledger'),
  ('finance', 'account-statement.export', 'finance.account-statement.export', 'Export account statement and general ledger'),
  ('finance', 'profit-loss.view', 'finance.profit-loss.view', 'View journal-backed profit and loss'),

  ('hrm', 'view', 'hrm.view', 'View HRM module'),
  ('hrm', 'create', 'hrm.create', 'Create HRM records'),
  ('hrm', 'update', 'hrm.update', 'Update HRM records'),
  ('hrm', 'delete', 'hrm.delete', 'Delete HRM records'),
  ('hrm', 'attendance.view', 'hrm.attendance.view', 'View HRM attendance'),
  ('hrm', 'attendance.manage', 'hrm.attendance.manage', 'Manage attendance'),
  ('hrm', 'attendance.create', 'hrm.attendance.create', 'Create HRM attendance'),
  ('hrm', 'attendance.update', 'hrm.attendance.update', 'Update HRM attendance'),
  ('hrm', 'attendance.delete', 'hrm.attendance.delete', 'Delete HRM attendance'),
  ('hrm', 'payroll.view', 'hrm.payroll.view', 'View payroll'),
  ('hrm', 'payroll.manage', 'hrm.payroll.manage', 'Manage payroll'),
  ('hrm', 'payroll.create', 'hrm.payroll.create', 'Create HRM payroll'),
  ('hrm', 'payroll.update', 'hrm.payroll.update', 'Update HRM payroll'),
  ('hrm', 'payroll.delete', 'hrm.payroll.delete', 'Delete HRM payroll'),
  ('hrm', 'departments.view', 'hrm.departments.view', 'View HRM departments'),
  ('hrm', 'departments.create', 'hrm.departments.create', 'Create HRM departments'),
  ('hrm', 'departments.update', 'hrm.departments.update', 'Update HRM departments'),
  ('hrm', 'departments.delete', 'hrm.departments.delete', 'Delete HRM departments'),
  ('hrm', 'designations.view', 'hrm.designations.view', 'View HRM designations'),
  ('hrm', 'designations.create', 'hrm.designations.create', 'Create HRM designations'),
  ('hrm', 'designations.update', 'hrm.designations.update', 'Update HRM designations'),
  ('hrm', 'designations.delete', 'hrm.designations.delete', 'Delete HRM designations'),
  ('hrm', 'shifts.view', 'hrm.shifts.view', 'View HRM shifts'),
  ('hrm', 'shifts.create', 'hrm.shifts.create', 'Create HRM shifts'),
  ('hrm', 'shifts.update', 'hrm.shifts.update', 'Update HRM shifts'),
  ('hrm', 'shifts.delete', 'hrm.shifts.delete', 'Delete HRM shifts'),
  ('hrm', 'holidays.view', 'hrm.holidays.view', 'View HRM holidays'),
  ('hrm', 'holidays.create', 'hrm.holidays.create', 'Create HRM holidays'),
  ('hrm', 'holidays.update', 'hrm.holidays.update', 'Update HRM holidays'),
  ('hrm', 'holidays.delete', 'hrm.holidays.delete', 'Delete HRM holidays'),
  ('hrm', 'employees.view', 'hrm.employees.view', 'View HRM employees'),
  ('hrm', 'employees.create', 'hrm.employees.create', 'Create HRM employees'),
  ('hrm', 'employees.update', 'hrm.employees.update', 'Update HRM employees'),
  ('hrm', 'employees.delete', 'hrm.employees.delete', 'Delete HRM employees'),
  ('hrm', 'leaves.view', 'hrm.leaves.view', 'View HRM leaves'),
  ('hrm', 'leaves.create', 'hrm.leaves.create', 'Create HRM leaves'),
  ('hrm', 'leaves.update', 'hrm.leaves.update', 'Update HRM leaves'),
  ('hrm', 'leaves.delete', 'hrm.leaves.delete', 'Delete HRM leaves'),

  ('settings', 'general.view', 'settings.general.view', 'View general settings'),
  ('settings', 'general.update', 'settings.general.update', 'Update general settings'),
  ('settings', 'website.view', 'settings.website.view', 'View website settings'),
  ('settings', 'website.update', 'settings.website.update', 'Update website settings'),
  ('settings', 'app.view', 'settings.app.view', 'View app settings'),
  ('settings', 'app.update', 'settings.app.update', 'Update app settings'),
  ('settings', 'financial.view', 'settings.financial.view', 'View financial settings'),
  ('settings', 'financial.update', 'settings.financial.update', 'Update financial settings'),
  ('settings', 'cloudinary.view', 'settings.cloudinary.view', 'View managed media usage'),
  ('settings', 'cloudinary.update', 'settings.cloudinary.update', 'Update stored Cloudinary page settings'),
  ('settings', 'health.view', 'settings.health.view', 'View detailed service health'),
  ('settings', 'email.view', 'settings.email.view', 'View SMTP configuration'),
  ('settings', 'email.update', 'settings.email.update', 'Update SMTP configuration'),
  ('settings', 'email.test', 'settings.email.test', 'Test saved SMTP configuration'),
  ('settings', 'backup.view', 'settings.backup.view', 'View backup configuration'),
  ('settings', 'backup.update', 'settings.backup.update', 'Update backup configuration'),
  ('settings', 'backup.history', 'settings.backup.history', 'View backup history and recovery readiness'),
  ('settings', 'backup.export', 'settings.backup.export', 'Export a manual company backup'),
  ('settings', 'backup.download', 'settings.backup.download', 'Download a stored backup'),
  ('settings', 'backup.verify', 'settings.backup.verify', 'Verify backup integrity'),
  ('settings', 'backup.preview', 'settings.backup.preview', 'Preview backup restore compatibility'),
  ('settings', 'system.view', 'settings.system.view', 'View system settings'),
  ('settings', 'system.update', 'settings.system.update', 'Update system settings'),
  ('settings', 'audit.view', 'settings.audit.view', 'View audit configuration'),
  ('settings', 'audit.update', 'settings.audit.update', 'Update audit configuration'),
  ('auditLogs', 'prune', 'auditLogs.prune', 'Prune audit logs by retention age'),
  ('settings', 'other.view', 'settings.other.view', 'View other settings'),
  ('settings', 'other.update', 'settings.other.update', 'Update other settings'),
  ('settings', 'view', 'settings.view', 'View settings'),
  ('settings', 'update', 'settings.update', 'Update settings'),
  ('notifications', 'view', 'notifications.view', 'Master access to optional notifications'),
  ('notifications', 'read', 'notifications.read', 'Mark a personal notification read'),
  ('notifications', 'read-all', 'notifications.read-all', 'Mark visible personal notifications read'),
  ('notifications', 'delete', 'notifications.delete', 'Delete visible personal notifications'),
  ('notifications', 'dismiss', 'notifications.dismiss', 'Dismiss visible shared notices privately'),
  ('notifications', 'send-self', 'notifications.send-self', 'Create own categorized notice'),
  ('notifications', 'send-others', 'notifications.send-others', 'Send categorized notice to same-company user'),
  ('notifications', 'legacy.view', 'notifications.legacy.view', 'Review unclassified legacy notices (protected company owner / platform only)'),
  ('notifications', 'general.view', 'notifications.general.view', 'View General notices notifications'),
  ('notifications', 'announcements.view', 'notifications.announcements.view', 'View Company announcements notifications'),
  ('notifications', 'sales.view', 'notifications.sales.view', 'View Sales notifications'),
  ('notifications', 'pos.view', 'notifications.pos.view', 'View POS notifications'),
  ('notifications', 'sales-returns.view', 'notifications.sales-returns.view', 'View Sales returns notifications'),
  ('notifications', 'low-stock.view', 'notifications.low-stock.view', 'View Low stock notifications'),
  ('notifications', 'expiry.view', 'notifications.expiry.view', 'View Expired and expiring batches notifications'),
  ('notifications', 'stock-transfer.view', 'notifications.stock-transfer.view', 'View Stock transfers notifications'),
  ('notifications', 'stock-adjustment.view', 'notifications.stock-adjustment.view', 'View Stock adjustments notifications'),
  ('notifications', 'purchase.view', 'notifications.purchase.view', 'View Purchases notifications'),
  ('notifications', 'purchase-returns.view', 'notifications.purchase-returns.view', 'View Purchase returns notifications'),
  ('notifications', 'suppliers.view', 'notifications.suppliers.view', 'View Supplier alerts notifications'),
  ('notifications', 'payments.view', 'notifications.payments.view', 'View Overdue invoice payments notifications'),
  ('notifications', 'bank-transfer.view', 'notifications.bank-transfer.view', 'View Bank transfers notifications'),
  ('notifications', 'accounting.view', 'notifications.accounting.view', 'View Accounting notifications'),
  ('notifications', 'financial.view', 'notifications.financial.view', 'View Financial alerts notifications'),
  ('notifications', 'employees.view', 'notifications.employees.view', 'View Employees notifications'),
  ('notifications', 'attendance.view', 'notifications.attendance.view', 'View Attendance notifications'),
  ('notifications', 'leaves.view', 'notifications.leaves.view', 'View Leaves notifications'),
  ('notifications', 'overtime.view', 'notifications.overtime.view', 'View Overtime notifications'),
  ('notifications', 'payroll.view', 'notifications.payroll.view', 'View Payroll notifications'),
  ('notifications', 'audit.view', 'notifications.audit.view', 'View Audit notifications'),
  ('notifications', 'backup.view', 'notifications.backup.view', 'View Backup notifications'),
  ('notifications', 'users.view', 'notifications.users.view', 'View User management notifications'),
  ('notifications', 'roles.view', 'notifications.roles.view', 'View Role changes notifications'),
  ('messages', 'view', 'messages.view', 'Master access to own messages'),
  ('messages', 'read', 'messages.read', 'Mark received messages as read'),
  ('messages', 'delete', 'messages.delete', 'Delete a message for both participants'),
  ('messages', 'send-self', 'messages.send-self', 'Send a note to yourself'),
  ('messages', 'send-others', 'messages.send-others', 'Send messages and view eligible recipient directory'),
  ('profile', 'update', 'profile.update', 'Edit own profile information and avatar'),
  ('attendanceSelf', 'register', 'attendanceSelf.register', 'Register own attendance passkey'),
  ('attendanceSelf', 'punch', 'attendanceSelf.punch', 'Record own passkey attendance')
ON CONFLICT ("key") DO UPDATE SET
  "module" = EXCLUDED."module",
  "action" = EXCLUDED."action",
  "description" = EXCLUDED."description";

DO $$
DECLARE
  c RECORD;
  rp RECORD;
  v_role_id TEXT;
BEGIN
  FOR c IN SELECT "id" FROM "Company" LOOP
    INSERT INTO "Role" ("companyId", "name", "slug", "description", "isSystem", "status")
    VALUES
      (c."id", 'Admin', 'admin', 'Company admin with full company access', true, true),
      (c."id", 'Manager', 'manager', 'Manager access without role/user administration', true, true),
      (c."id", 'Cashier', 'cashier', 'POS operator access', true, true),
      (c."id", 'Inventory Manager', 'inventory-manager', 'Inventory and stock access', true, true),
      (c."id", 'Purchase Manager', 'purchase-manager', 'Purchase and supplier access', true, true),
      (c."id", 'Accountant', 'accountant', 'Finance and accounting access', true, true),
      (c."id", 'HR Manager', 'hr-manager', 'HRM access', true, true),
      (c."id", 'Report Viewer', 'report-viewer', 'Read-only report access', true, true),
      (c."id", 'Tester Read Only', 'tester-read-only', 'Safe read-only testing access', true, true)
    ON CONFLICT ("companyId", "slug") DO UPDATE SET
      "name" = EXCLUDED."name",
      "description" = EXCLUDED."description",
      "isSystem" = true,
      "status" = true,
      "updatedAt" = NOW();

    FOR rp IN
      SELECT * FROM (VALUES
        ('admin', ARRAY[
          'dashboard.view','users.view','users.create','users.update','users.delete','roles.view','roles.manage',
          'products.view','products.export','products.expired.view','products.low-stock.view','products.print.barcode','products.print.qr','products.create','products.import','products.update','products.delete',
          'categories.view','categories.create','categories.update','categories.delete',
          'subCategories.view','subCategories.create','subCategories.update','subCategories.delete',
          'brands.view','brands.create','brands.update','brands.delete',
          'units.view','units.create','units.update','units.delete',
          'warranties.view','warranties.create','warranties.update','warranties.delete',
          'stores.view','stores.create','stores.update','stores.delete',
          'warehouses.view','warehouses.create','warehouses.update','warehouses.delete',
          'customers.view','customers.create','customers.update','customers.delete',
          'billers.view','billers.create','billers.update','billers.delete',
          'suppliers.view','suppliers.create','suppliers.update','suppliers.delete',
          'sales.view','sales.create','sales.update','sales.delete','pos.view','pos.create','pos.scanner.manage',
          'purchases.view','purchases.orders.view','purchases.returns.view','purchases.create','purchases.orders.create','purchases.returns.create','purchases.update','purchases.orders.update','purchases.returns.update','purchases.returns.complete','purchases.delete','purchases.orders.delete','purchases.returns.delete','purchases.landed-cost.view','purchases.landed-cost.manage','purchases.landed-cost.post',
          'stock.view','stock.valuation.view','stock.alerts.view','stock.alerts.generate','stock.adjustments.view','stock.update','stock.alerts.update','stock.adjust','stock.valuation.revalue','stock.adjustments.create','stock.adjustments.update','stock.transfer','stock.transfers.view','stock.transfers.create','stock.transfers.export','stock.delete','stock.adjustments.delete','stock.count.view','stock.count.export','stock.count.manage','stock.count.create','stock.count.record','stock.count.submit','stock.count.cancel','stock.count.approve','stock.count.reopen','stock.count.post',
          'manufacturing.view','manufacturing.bom.view','manufacturing.order.view','manufacturing.order.export','manufacturing.bom.manage','manufacturing.bom.create','manufacturing.bom.update','manufacturing.bom.activate','manufacturing.bom.archive','manufacturing.bom.delete','manufacturing.order.manage','manufacturing.order.create','manufacturing.order.release','manufacturing.order.replan','manufacturing.order.cancel','manufacturing.order.delete','manufacturing.complete','manufacturing.reverse',
          'reports.view','reports.export','reports.sales.view','reports.sales.export','reports.purchases.view','reports.purchases.export','reports.inventory.view','reports.inventory.export','reports.invoices.view','reports.invoices.export','reports.suppliers.view','reports.suppliers.export','reports.customers.view','reports.customers.export','reports.products.view','reports.products.export','reports.expenses.view','reports.expenses.export','reports.incomes.view','reports.incomes.export','reports.taxes.view','reports.taxes.export','reports.profit-loss.view','reports.profit-loss.export','reports.annual.view','reports.annual.export',
          'promo.view','promo.create','promo.update','promo.delete','promo.coupons.view','promo.coupons.create','promo.coupons.update','promo.coupons.delete','promo.gift-cards.view','promo.gift-cards.create','promo.gift-cards.update','promo.gift-cards.delete','promo.discounts.view','promo.discounts.create','promo.discounts.update','promo.discounts.delete',
          'finance.view','finance.balance-sheet.view','finance.trial-balance.view','finance.cash-flow.view','finance.account-statement.view','finance.profit-loss.view','finance.bank.view','finance.bank.create','finance.bank.update','finance.bank.delete','finance.bank.export','finance.transfer.view','finance.transfer.create','finance.transfer.update','finance.transfer.delete','finance.transfer.export','finance.expenses.view','finance.expenses.create','finance.expenses.update','finance.expenses.delete','finance.expenses.export','finance.income.view','finance.income.create','finance.income.update','finance.income.delete','finance.income.export','ledgers.customer.view','ledgers.customer.export','ledgers.supplier.view','ledgers.supplier.export','ledgers.customer.receipt','ledgers.customer.refund','ledgers.customer.adjust','ledgers.supplier.payment','ledgers.supplier.refund','ledgers.supplier.adjust','finance.create','finance.update','finance.delete','finance.bank.manage','finance.transfer.manage',
          'hrm.view','hrm.leaves.view','hrm.attendance.view','hrm.employees.view','hrm.departments.view','hrm.designations.view','hrm.shifts.view','hrm.holidays.view','hrm.create','hrm.leaves.create','hrm.employees.create','hrm.departments.create','hrm.designations.create','hrm.shifts.create','hrm.holidays.create','hrm.update','hrm.leaves.update','hrm.employees.update','hrm.departments.update','hrm.designations.update','hrm.shifts.update','hrm.holidays.update','hrm.delete','hrm.leaves.delete','hrm.employees.delete','hrm.departments.delete','hrm.designations.delete','hrm.shifts.delete','hrm.holidays.delete','hrm.attendance.manage','hrm.attendance.create','hrm.attendance.update','hrm.attendance.delete','hrm.payroll.view','hrm.payroll.manage','hrm.payroll.create','hrm.payroll.update','hrm.payroll.delete',
          'settings.view','settings.update','settings.cloudinary.view','settings.cloudinary.update','settings.health.view','settings.email.view','settings.email.update','settings.email.test','settings.backup.view','settings.backup.update','settings.backup.history','settings.backup.export','settings.backup.download','settings.backup.verify','settings.backup.preview','settings.system.view','settings.system.update','settings.audit.view','settings.audit.update','auditLogs.view','settings.other.view','settings.other.update','settings.general.view','settings.general.update','settings.website.view','settings.website.update','settings.app.view','settings.app.update','settings.financial.view','settings.financial.update','stock.manage.view','stock.manage.update','stock.manage.export','stock.batches.view','stock.batches.create','stock.batches.update','stock.batches.delete'
        ]::TEXT[]),
        ('manager', ARRAY[
          'dashboard.view','products.view','products.export','products.expired.view','products.low-stock.view','products.print.barcode','products.print.qr','products.create','products.import','products.update',
          'categories.view','brands.view','units.view','warranties.view','stores.view','warehouses.view',
          'customers.view','customers.create','customers.update','billers.view','suppliers.view','suppliers.create','suppliers.update',
          'sales.view','sales.create','sales.update','pos.view','pos.create','pos.scanner.manage',
          'purchases.view','purchases.orders.view','purchases.returns.view','purchases.create','purchases.orders.create','purchases.returns.create','purchases.update','purchases.orders.update','purchases.returns.update','purchases.returns.complete','purchases.landed-cost.view','purchases.landed-cost.manage','purchases.landed-cost.post','stock.view','stock.valuation.view','stock.alerts.view','stock.alerts.generate','stock.adjustments.view','stock.update','stock.alerts.update','stock.adjust','stock.valuation.revalue','stock.adjustments.create','stock.adjustments.update','stock.transfer','stock.transfers.view','stock.transfers.create','stock.transfers.export','stock.count.view','stock.count.export','stock.count.manage','stock.count.create','stock.count.record','stock.count.submit','stock.count.cancel','stock.count.approve','stock.count.reopen','stock.count.post',
          'manufacturing.view','manufacturing.bom.view','manufacturing.order.view','manufacturing.order.export','manufacturing.bom.manage','manufacturing.bom.create','manufacturing.bom.update','manufacturing.bom.activate','manufacturing.bom.archive','manufacturing.bom.delete','manufacturing.order.manage','manufacturing.order.create','manufacturing.order.release','manufacturing.order.replan','manufacturing.order.cancel','manufacturing.order.delete','manufacturing.complete','manufacturing.reverse',
          'reports.view','reports.export','reports.sales.view','reports.sales.export','reports.purchases.view','reports.purchases.export','reports.inventory.view','reports.inventory.export','reports.invoices.view','reports.invoices.export','reports.suppliers.view','reports.suppliers.export','reports.customers.view','reports.customers.export','reports.products.view','reports.products.export','reports.expenses.view','reports.expenses.export','reports.incomes.view','reports.incomes.export','reports.taxes.view','reports.taxes.export','reports.profit-loss.view','reports.profit-loss.export','reports.annual.view','reports.annual.export','promo.view','promo.update','promo.coupons.view','promo.coupons.update','promo.gift-cards.view','promo.gift-cards.update','promo.discounts.view','promo.discounts.update','stock.manage.view','stock.manage.update','stock.manage.export','stock.batches.view','stock.batches.create','stock.batches.update'
        ]::TEXT[]),
        ('cashier', ARRAY[
          'dashboard.view','pos.view','pos.create','pos.scanner.manage','sales.view','sales.create','customers.view','customers.create'
        ]::TEXT[]),
        ('inventory-manager', ARRAY[
          'dashboard.view','products.view','products.export','products.expired.view','products.low-stock.view','products.print.barcode','products.print.qr','products.create','products.import','products.update','categories.view','brands.view','units.view','warranties.view',
          'stores.view','warehouses.view','suppliers.view','purchases.landed-cost.view','purchases.landed-cost.post','stock.view','stock.valuation.view','stock.alerts.view','stock.alerts.generate','stock.adjustments.view','stock.update','stock.alerts.update','stock.adjust','stock.valuation.revalue','stock.adjustments.create','stock.adjustments.update','stock.transfer','stock.transfers.view','stock.transfers.create','stock.transfers.export','stock.count.view','stock.count.export','stock.count.manage','stock.count.create','stock.count.record','stock.count.submit','stock.count.cancel','stock.count.approve','stock.count.reopen','stock.count.post','manufacturing.view','manufacturing.bom.view','manufacturing.order.view','manufacturing.order.export','manufacturing.bom.manage','manufacturing.bom.create','manufacturing.bom.update','manufacturing.bom.activate','manufacturing.bom.archive','manufacturing.bom.delete','manufacturing.order.manage','manufacturing.order.create','manufacturing.order.release','manufacturing.order.replan','manufacturing.order.cancel','manufacturing.order.delete','manufacturing.complete','manufacturing.reverse','reports.view','reports.export','reports.sales.view','reports.sales.export','reports.purchases.view','reports.purchases.export','reports.inventory.view','reports.inventory.export','reports.invoices.view','reports.invoices.export','reports.suppliers.view','reports.suppliers.export','reports.customers.view','reports.customers.export','reports.products.view','reports.products.export','reports.expenses.view','reports.expenses.export','reports.incomes.view','reports.incomes.export','reports.taxes.view','reports.taxes.export','reports.profit-loss.view','reports.profit-loss.export','reports.annual.view','reports.annual.export','stock.manage.view','stock.manage.update','stock.manage.export','stock.batches.view','stock.batches.create','stock.batches.update'
        ]::TEXT[]),
        ('purchase-manager', ARRAY[
          'dashboard.view','purchases.view','purchases.orders.view','purchases.returns.view','purchases.create','purchases.orders.create','purchases.returns.create','purchases.update','purchases.orders.update','purchases.returns.update','purchases.returns.complete','purchases.delete','purchases.orders.delete','purchases.returns.delete','purchases.landed-cost.view','purchases.landed-cost.manage','purchases.landed-cost.post','suppliers.view','suppliers.create','suppliers.update','suppliers.delete','products.view','products.export','products.expired.view','products.low-stock.view','products.print.barcode','products.print.qr','warehouses.view','manufacturing.view','manufacturing.bom.view','manufacturing.order.view','manufacturing.order.export','reports.view','reports.export','reports.sales.view','reports.sales.export','reports.purchases.view','reports.purchases.export','reports.inventory.view','reports.inventory.export','reports.invoices.view','reports.invoices.export','reports.suppliers.view','reports.suppliers.export','reports.customers.view','reports.customers.export','reports.products.view','reports.products.export','reports.expenses.view','reports.expenses.export','reports.incomes.view','reports.incomes.export','reports.taxes.view','reports.taxes.export','reports.profit-loss.view','reports.profit-loss.export','reports.annual.view','reports.annual.export'
        ]::TEXT[]),
        ('accountant', ARRAY[
          'dashboard.view','finance.view','finance.balance-sheet.view','finance.balance-sheet.export','finance.trial-balance.view','finance.trial-balance.export','finance.cash-flow.view','finance.cash-flow.export','finance.account-statement.view','finance.account-statement.export','finance.profit-loss.view','finance.bank.view','finance.bank.create','finance.bank.update','finance.bank.delete','finance.bank.export','finance.transfer.view','finance.transfer.create','finance.transfer.update','finance.transfer.delete','finance.transfer.export','finance.expenses.view','finance.expenses.create','finance.expenses.update','finance.expenses.delete','finance.expenses.export','finance.income.view','finance.income.create','finance.income.update','finance.income.delete','finance.income.export','ledgers.customer.view','ledgers.customer.export','ledgers.supplier.view','ledgers.supplier.export','ledgers.customer.receipt','ledgers.customer.refund','ledgers.customer.adjust','ledgers.supplier.payment','ledgers.supplier.refund','ledgers.supplier.adjust','finance.create','finance.update','finance.delete','finance.bank.manage','finance.transfer.manage','sales.view','purchases.view','purchases.orders.view','purchases.returns.view','purchases.landed-cost.view','purchases.landed-cost.post','customers.view','suppliers.view','manufacturing.view','manufacturing.bom.view','manufacturing.order.view','manufacturing.order.export','reports.view','reports.export','reports.sales.view','reports.sales.export','reports.purchases.view','reports.purchases.export','reports.inventory.view','reports.inventory.export','reports.invoices.view','reports.invoices.export','reports.suppliers.view','reports.suppliers.export','reports.customers.view','reports.customers.export','reports.products.view','reports.products.export','reports.expenses.view','reports.expenses.export','reports.incomes.view','reports.incomes.export','reports.taxes.view','reports.taxes.export','reports.profit-loss.view','reports.profit-loss.export','reports.annual.view','reports.annual.export'
        ]::TEXT[]),
        ('hr-manager', ARRAY[
          'dashboard.view','hrm.view','hrm.leaves.view','hrm.attendance.view','hrm.employees.view','hrm.departments.view','hrm.designations.view','hrm.shifts.view','hrm.holidays.view','hrm.create','hrm.leaves.create','hrm.employees.create','hrm.departments.create','hrm.designations.create','hrm.shifts.create','hrm.holidays.create','hrm.update','hrm.leaves.update','hrm.employees.update','hrm.departments.update','hrm.designations.update','hrm.shifts.update','hrm.holidays.update','hrm.delete','hrm.leaves.delete','hrm.employees.delete','hrm.departments.delete','hrm.designations.delete','hrm.shifts.delete','hrm.holidays.delete','hrm.attendance.manage','hrm.attendance.create','hrm.attendance.update','hrm.attendance.delete','hrm.payroll.view','hrm.payroll.manage','hrm.payroll.create','hrm.payroll.update','hrm.payroll.delete','users.view','reports.view','reports.sales.view','reports.purchases.view','reports.inventory.view','reports.invoices.view','reports.suppliers.view','reports.customers.view','reports.products.view','reports.expenses.view','reports.incomes.view','reports.taxes.view','reports.profit-loss.view','reports.annual.view'
        ]::TEXT[]),
        ('report-viewer', ARRAY[
          'dashboard.view','reports.view','reports.export','reports.sales.view','reports.sales.export','reports.purchases.view','reports.purchases.export','reports.inventory.view','reports.inventory.export','reports.invoices.view','reports.invoices.export','reports.suppliers.view','reports.suppliers.export','reports.customers.view','reports.customers.export','reports.products.view','reports.products.export','reports.expenses.view','reports.expenses.export','reports.incomes.view','reports.incomes.export','reports.taxes.view','reports.taxes.export','reports.profit-loss.view','reports.profit-loss.export','reports.annual.view','reports.annual.export','products.view','products.export','products.expired.view','products.low-stock.view','products.print.barcode','products.print.qr','sales.view','purchases.view','purchases.orders.view','purchases.returns.view','purchases.landed-cost.view','customers.view','suppliers.view','finance.view','finance.balance-sheet.view','finance.balance-sheet.export','finance.trial-balance.view','finance.trial-balance.export','finance.cash-flow.view','finance.cash-flow.export','finance.account-statement.view','finance.account-statement.export','finance.profit-loss.view','finance.bank.view','finance.bank.export','finance.transfer.view','finance.transfer.export','finance.expenses.view','finance.expenses.export','finance.income.view','finance.income.export','ledgers.customer.view','ledgers.customer.export','ledgers.supplier.view','ledgers.supplier.export','hrm.view','hrm.leaves.view','hrm.attendance.view','hrm.employees.view','hrm.departments.view','hrm.designations.view','hrm.shifts.view','hrm.holidays.view','stock.count.view','stock.count.export','manufacturing.view','manufacturing.bom.view','manufacturing.order.view','manufacturing.order.export'
        ]::TEXT[]),
        ('tester-read-only', ARRAY[
          'dashboard.view','products.view','products.expired.view','products.low-stock.view','products.print.barcode','products.print.qr','sales.view','purchases.view','purchases.orders.view','purchases.returns.view','customers.view','suppliers.view','reports.view','reports.sales.view','reports.purchases.view','reports.inventory.view','reports.invoices.view','reports.suppliers.view','reports.customers.view','reports.products.view','reports.expenses.view','reports.incomes.view','reports.taxes.view','reports.profit-loss.view','reports.annual.view'
        ]::TEXT[])
      ) AS role_permissions(slug, keys)
    LOOP
      SELECT "id" INTO v_role_id
      FROM "Role"
      WHERE "companyId" = c."id" AND "slug" = rp.slug
      LIMIT 1;

      IF v_role_id IS NOT NULL THEN
        DELETE FROM "RolePermission" WHERE "roleId" = v_role_id;

        INSERT INTO "RolePermission" ("roleId", "permissionId")
        SELECT v_role_id, p."id"
        FROM "Permission" p
        WHERE p."key" = ANY(rp.keys)
        ON CONFLICT ("roleId", "permissionId") DO NOTHING;
      END IF;
    END LOOP;

    UPDATE "User" u
    SET "roleId" = r."id", "roleType" = 'ADMIN'
    FROM "Role" r
    WHERE u."companyId" = c."id"
      AND r."companyId" = c."id"
      AND r."slug" = 'admin'
      AND (u."roleId" IS NULL OR u."roleType" IN ('SUPER_ADMIN','ADMIN'))
      AND (u."roleType" IN ('SUPER_ADMIN','ADMIN') OR u."email" ILIKE 'admin@%');

    UPDATE "User" u
    SET "roleId" = r."id"
    FROM "Role" r
    WHERE u."companyId" = c."id"
      AND r."companyId" = c."id"
      AND r."slug" = 'manager'
      AND u."roleId" IS NULL
      AND u."roleType" IN ('MANAGER','SUPERVISOR');

    UPDATE "User" u
    SET "roleId" = r."id"
    FROM "Role" r
    WHERE u."companyId" = c."id"
      AND r."companyId" = c."id"
      AND r."slug" = 'cashier'
      AND u."roleId" IS NULL
      AND u."roleType" IN ('CASHIER','STAFF');
  END LOOP;
END $$;

COMMIT;
