-- Phase 16B: targeted indexes for the tenant list/dashboard/report paths that
-- filter by company/date/status most frequently.  All indexes are additive and
-- preserve existing data and constraints.

CREATE INDEX IF NOT EXISTS "Company_createdAt_idx"
  ON "Company"("createdAt");
CREATE INDEX IF NOT EXISTS "Company_status_createdAt_idx"
  ON "Company"("status", "createdAt");

CREATE INDEX IF NOT EXISTS "User_companyId_status_idx"
  ON "User"("companyId", "status");
CREATE INDEX IF NOT EXISTS "User_companyId_roleId_idx"
  ON "User"("companyId", "roleId");
CREATE INDEX IF NOT EXISTS "User_companyId_createdAt_idx"
  ON "User"("companyId", "createdAt");

CREATE INDEX IF NOT EXISTS "Product_companyId_createdAt_idx"
  ON "Product"("companyId", "createdAt");
CREATE INDEX IF NOT EXISTS "Product_companyId_status_createdAt_idx"
  ON "Product"("companyId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Product_companyId_expiryDate_idx"
  ON "Product"("companyId", "expiryDate");
CREATE INDEX IF NOT EXISTS "Product_companyId_categoryId_idx"
  ON "Product"("companyId", "categoryId");
CREATE INDEX IF NOT EXISTS "Product_companyId_brandId_idx"
  ON "Product"("companyId", "brandId");
CREATE INDEX IF NOT EXISTS "Product_companyId_storeId_idx"
  ON "Product"("companyId", "storeId");
CREATE INDEX IF NOT EXISTS "Product_companyId_warehouseId_idx"
  ON "Product"("companyId", "warehouseId");
CREATE INDEX IF NOT EXISTS "Product_companyId_status_quantity_idx"
  ON "Product"("companyId", "status", "quantity");

CREATE INDEX IF NOT EXISTS "Sale_companyId_createdAt_idx"
  ON "Sale"("companyId", "createdAt");
CREATE INDEX IF NOT EXISTS "Sale_companyId_status_createdAt_idx"
  ON "Sale"("companyId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Sale_companyId_customerId_createdAt_idx"
  ON "Sale"("companyId", "customerId", "createdAt");
CREATE INDEX IF NOT EXISTS "Sale_companyId_storeId_createdAt_idx"
  ON "Sale"("companyId", "storeId", "createdAt");
CREATE INDEX IF NOT EXISTS "Sale_companyId_warehouseId_createdAt_idx"
  ON "Sale"("companyId", "warehouseId", "createdAt");

CREATE INDEX IF NOT EXISTS "SaleReturn_companyId_createdAt_idx"
  ON "SaleReturn"("companyId", "createdAt");

CREATE INDEX IF NOT EXISTS "Payment_companyId_paidAt_idx"
  ON "Payment"("companyId", "paidAt");
CREATE INDEX IF NOT EXISTS "Payment_saleId_status_paymentMethod_idx"
  ON "Payment"("saleId", "status", "paymentMethod");
CREATE INDEX IF NOT EXISTS "Payment_purchaseId_status_paymentMethod_idx"
  ON "Payment"("purchaseId", "status", "paymentMethod");

CREATE INDEX IF NOT EXISTS "Purchase_companyId_createdAt_idx"
  ON "Purchase"("companyId", "createdAt");
CREATE INDEX IF NOT EXISTS "Purchase_companyId_status_createdAt_idx"
  ON "Purchase"("companyId", "status", "createdAt");
CREATE INDEX IF NOT EXISTS "Purchase_companyId_supplierId_createdAt_idx"
  ON "Purchase"("companyId", "supplierId", "createdAt");
CREATE INDEX IF NOT EXISTS "Purchase_companyId_dueDate_idx"
  ON "Purchase"("companyId", "dueDate");
CREATE INDEX IF NOT EXISTS "PurchaseReturn_companyId_status_completedAt_idx"
  ON "PurchaseReturn"("companyId", "status", "completedAt");

CREATE INDEX IF NOT EXISTS "StockMovement_companyId_createdAt_idx"
  ON "StockMovement"("companyId", "createdAt");
CREATE INDEX IF NOT EXISTS "StockMovement_companyId_productId_createdAt_idx"
  ON "StockMovement"("companyId", "productId", "createdAt");
CREATE INDEX IF NOT EXISTS "StockAdjustment_companyId_date_idx"
  ON "StockAdjustment"("companyId", "date");
CREATE INDEX IF NOT EXISTS "StockAdjustment_companyId_productId_date_idx"
  ON "StockAdjustment"("companyId", "productId", "date");
CREATE INDEX IF NOT EXISTS "StockTransfer_companyId_date_idx"
  ON "StockTransfer"("companyId", "date");

CREATE INDEX IF NOT EXISTS "Expense_companyId_expenseDate_idx"
  ON "Expense"("companyId", "expenseDate");
CREATE INDEX IF NOT EXISTS "Expense_companyId_status_expenseDate_idx"
  ON "Expense"("companyId", "status", "expenseDate");
CREATE INDEX IF NOT EXISTS "Expense_companyId_categoryId_expenseDate_idx"
  ON "Expense"("companyId", "categoryId", "expenseDate");

CREATE INDEX IF NOT EXISTS "Income_companyId_incomeDate_idx"
  ON "Income"("companyId", "incomeDate");
CREATE INDEX IF NOT EXISTS "Income_companyId_status_incomeDate_idx"
  ON "Income"("companyId", "status", "incomeDate");
CREATE INDEX IF NOT EXISTS "Income_companyId_categoryId_incomeDate_idx"
  ON "Income"("companyId", "categoryId", "incomeDate");

CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_companyId_purchaseDate_idx"
  ON "SuperAdminPurchaseTransaction"("companyId", "purchaseDate");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_packageId_purchaseDate_idx"
  ON "SuperAdminPurchaseTransaction"("packageId", "purchaseDate");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_subscriptionStatus_expiryDate_idx"
  ON "SuperAdminPurchaseTransaction"("subscriptionStatus", "expiryDate");
CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_status_createdAt_idx"
  ON "SuperAdminActivityLog"("status", "createdAt");
CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_module_createdAt_idx"
  ON "SuperAdminActivityLog"("module", "createdAt");

-- The analytics/report SQL normalizes legacy currency values with this exact
-- expression.  An expression index lets PostgreSQL use the date/currency path
-- without changing historical rows or requiring an extension.
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_normalizedCurrency_purchaseDate_idx"
  ON "SuperAdminPurchaseTransaction"(
    (UPPER(COALESCE(NULLIF(BTRIM("currency"), ''), 'USD'))),
    "purchaseDate"
  );
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_lowerStatus_purchaseDate_idx"
  ON "SuperAdminPurchaseTransaction"((LOWER("status")), "purchaseDate");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_lowerSubscriptionStatus_expiryDate_idx"
  ON "SuperAdminPurchaseTransaction"((LOWER("subscriptionStatus")), "expiryDate");
CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_lowerStatus_createdAt_idx"
  ON "SuperAdminActivityLog"((LOWER("status")), "createdAt");

-- Sales dashboard item aggregation join support.
CREATE INDEX IF NOT EXISTS "SaleItem_saleId_idx" ON "SaleItem"("saleId");
CREATE INDEX IF NOT EXISTS "SaleItem_productId_idx" ON "SaleItem"("productId");
