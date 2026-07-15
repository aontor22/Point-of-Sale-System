-- Next 20: normalize runtime-created tables into Prisma migrations.
-- This migration is intentionally idempotent so it can be deployed safely
-- whether the legacy runtime bootstrap already created the tables or not.

CREATE TABLE IF NOT EXISTS "BankAccount" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "accountName" TEXT NOT NULL,
  "bankName" TEXT NOT NULL,
  "accountNo" TEXT NOT NULL,
  "branch" TEXT,
  "accountType" TEXT NOT NULL DEFAULT 'CURRENT',
  "openingBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "currentBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "status" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BankAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "BankAccount_companyId_accountNo_key"
  ON "BankAccount"("companyId", "accountNo");
CREATE INDEX IF NOT EXISTS "BankAccount_companyId_status_idx"
  ON "BankAccount"("companyId", "status");

CREATE TABLE IF NOT EXISTS "MoneyTransfer" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "transferNo" TEXT NOT NULL,
  "fromAccountId" TEXT,
  "toAccountId" TEXT,
  "fromAccount" TEXT,
  "toAccount" TEXT,
  "amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "transferDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "status" TEXT NOT NULL DEFAULT 'COMPLETED',
  "note" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "MoneyTransfer_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "MoneyTransfer_companyId_transferNo_key"
  ON "MoneyTransfer"("companyId", "transferNo");
CREATE INDEX IF NOT EXISTS "MoneyTransfer_companyId_transferDate_idx"
  ON "MoneyTransfer"("companyId", "transferDate");
CREATE INDEX IF NOT EXISTS "MoneyTransfer_companyId_status_idx"
  ON "MoneyTransfer"("companyId", "status");

CREATE TABLE IF NOT EXISTS "Shift" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "startTime" TEXT NOT NULL DEFAULT '09:00',
  "endTime" TEXT NOT NULL DEFAULT '18:00',
  "breakMinutes" INTEGER NOT NULL DEFAULT 60,
  "workingHours" DECIMAL(12,2) NOT NULL DEFAULT 8,
  "status" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Shift_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Shift_companyId_name_key"
  ON "Shift"("companyId", "name");
CREATE INDEX IF NOT EXISTS "Shift_companyId_status_idx"
  ON "Shift"("companyId", "status");

CREATE TABLE IF NOT EXISTS "LeaveRequest" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "leaveType" TEXT NOT NULL DEFAULT 'CASUAL',
  "startDate" TIMESTAMP(3) NOT NULL,
  "endDate" TIMESTAMP(3) NOT NULL,
  "totalDays" DECIMAL(12,2) NOT NULL DEFAULT 1,
  "reason" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "approvedById" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "LeaveRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "LeaveRequest_companyId_employeeId_idx"
  ON "LeaveRequest"("companyId", "employeeId");
CREATE INDEX IF NOT EXISTS "LeaveRequest_companyId_status_idx"
  ON "LeaveRequest"("companyId", "status");
CREATE INDEX IF NOT EXISTS "LeaveRequest_companyId_startDate_idx"
  ON "LeaveRequest"("companyId", "startDate");

CREATE TABLE IF NOT EXISTS "Holiday" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "holidayDate" TIMESTAMP(3) NOT NULL,
  "type" TEXT NOT NULL DEFAULT 'PUBLIC',
  "note" TEXT,
  "status" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Holiday_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Holiday_companyId_title_holidayDate_key"
  ON "Holiday"("companyId", "title", "holidayDate");
CREATE INDEX IF NOT EXISTS "Holiday_companyId_holidayDate_idx"
  ON "Holiday"("companyId", "holidayDate");
CREATE INDEX IF NOT EXISTS "Holiday_companyId_status_idx"
  ON "Holiday"("companyId", "status");

CREATE TABLE IF NOT EXISTS "Payroll" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "employeeId" TEXT NOT NULL,
  "payrollMonth" TEXT NOT NULL,
  "basicSalary" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "allowances" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "deductions" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "netSalary" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "paymentStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "paymentDate" TIMESTAMP(3),
  "note" TEXT,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Payroll_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Payroll_companyId_employeeId_payrollMonth_key"
  ON "Payroll"("companyId", "employeeId", "payrollMonth");
CREATE INDEX IF NOT EXISTS "Payroll_companyId_paymentStatus_idx"
  ON "Payroll"("companyId", "paymentStatus");
CREATE INDEX IF NOT EXISTS "Payroll_companyId_payrollMonth_idx"
  ON "Payroll"("companyId", "payrollMonth");

CREATE TABLE IF NOT EXISTS "Coupon" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "code" TEXT NOT NULL,
  "name" TEXT NOT NULL,
  "discountType" TEXT NOT NULL DEFAULT 'PERCENTAGE',
  "discountValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "minimumPurchase" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "maxDiscount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "startDate" TIMESTAMP(3),
  "expiryDate" TIMESTAMP(3),
  "usageLimit" INTEGER NOT NULL DEFAULT 0,
  "usedCount" INTEGER NOT NULL DEFAULT 0,
  "status" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Coupon_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "Coupon_companyId_code_key"
  ON "Coupon"("companyId", "code");
CREATE INDEX IF NOT EXISTS "Coupon_companyId_status_idx"
  ON "Coupon"("companyId", "status");
CREATE INDEX IF NOT EXISTS "Coupon_companyId_expiryDate_idx"
  ON "Coupon"("companyId", "expiryDate");

CREATE TABLE IF NOT EXISTS "GiftCard" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "cardNo" TEXT NOT NULL,
  "holderName" TEXT NOT NULL,
  "initialBalance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "balance" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "expiryDate" TIMESTAMP(3),
  "status" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "GiftCard_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "GiftCard_companyId_cardNo_key"
  ON "GiftCard"("companyId", "cardNo");
CREATE INDEX IF NOT EXISTS "GiftCard_companyId_status_idx"
  ON "GiftCard"("companyId", "status");
CREATE INDEX IF NOT EXISTS "GiftCard_companyId_expiryDate_idx"
  ON "GiftCard"("companyId", "expiryDate");

CREATE TABLE IF NOT EXISTS "Discount" (
  "id" TEXT NOT NULL,
  "companyId" TEXT NOT NULL,
  "code" TEXT,
  "name" TEXT NOT NULL,
  "discountType" TEXT NOT NULL DEFAULT 'PERCENTAGE',
  "discountValue" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "appliesTo" TEXT NOT NULL DEFAULT 'ALL_PRODUCTS',
  "startDate" TIMESTAMP(3),
  "expiryDate" TIMESTAMP(3),
  "status" BOOLEAN NOT NULL DEFAULT true,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "Discount_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "Discount_companyId_code_idx"
  ON "Discount"("companyId", "code");
CREATE INDEX IF NOT EXISTS "Discount_companyId_status_idx"
  ON "Discount"("companyId", "status");
CREATE INDEX IF NOT EXISTS "Discount_companyId_expiryDate_idx"
  ON "Discount"("companyId", "expiryDate");

CREATE TABLE IF NOT EXISTS "DeleteAccountRequest" (
  "id" TEXT NOT NULL,
  "companyId" TEXT,
  "userId" TEXT,
  "userName" TEXT NOT NULL DEFAULT '',
  "userEmail" TEXT NOT NULL DEFAULT '',
  "roleName" TEXT,
  "reason" TEXT,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "reviewNote" TEXT,
  "reviewedById" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DeleteAccountRequest_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "DeleteAccountRequest_companyId_status_idx"
  ON "DeleteAccountRequest"("companyId", "status");
CREATE INDEX IF NOT EXISTS "DeleteAccountRequest_userId_requestedAt_idx"
  ON "DeleteAccountRequest"("userId", "requestedAt");

CREATE TABLE IF NOT EXISTS "UserNotification" (
  "id" TEXT NOT NULL,
  "companyId" TEXT,
  "userId" TEXT,
  "title" TEXT NOT NULL DEFAULT '',
  "message" TEXT,
  "type" TEXT NOT NULL DEFAULT 'INFO',
  "link" TEXT,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "createdById" TEXT,
  "readAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserNotification_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "UserNotification_companyId_userId_idx"
  ON "UserNotification"("companyId", "userId");
CREATE INDEX IF NOT EXISTS "UserNotification_companyId_isRead_idx"
  ON "UserNotification"("companyId", "isRead");
CREATE INDEX IF NOT EXISTS "UserNotification_userId_createdAt_idx"
  ON "UserNotification"("userId", "createdAt");

CREATE TABLE IF NOT EXISTS "UserMessage" (
  "id" TEXT NOT NULL,
  "companyId" TEXT,
  "fromUserId" TEXT,
  "fromName" TEXT,
  "fromEmail" TEXT,
  "toUserId" TEXT,
  "toName" TEXT,
  "toEmail" TEXT,
  "subject" TEXT NOT NULL DEFAULT '',
  "message" TEXT,
  "isRead" BOOLEAN NOT NULL DEFAULT false,
  "readAt" TIMESTAMP(3),
  "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserMessage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "UserMessage_companyId_toUserId_idx"
  ON "UserMessage"("companyId", "toUserId");
CREATE INDEX IF NOT EXISTS "UserMessage_companyId_fromUserId_idx"
  ON "UserMessage"("companyId", "fromUserId");
CREATE INDEX IF NOT EXISTS "UserMessage_toUserId_isRead_idx"
  ON "UserMessage"("toUserId", "isRead");
CREATE INDEX IF NOT EXISTS "UserMessage_sentAt_idx"
  ON "UserMessage"("sentAt");

CREATE TABLE IF NOT EXISTS "PosScanSession" (
  "id" TEXT NOT NULL,
  "token" TEXT NOT NULL,
  "companyId" TEXT,
  "createdById" TEXT,
  "scanCount" INTEGER NOT NULL DEFAULT 0,
  "lastScanId" TEXT,
  "lastScanCode" TEXT,
  "lastScanCreatedAt" TIMESTAMPTZ(6),
  "expiresAt" TIMESTAMPTZ(6) NOT NULL,
  "createdAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "PosScanSession_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "PosScanSession_token_idx"
  ON "PosScanSession"("token");
CREATE INDEX IF NOT EXISTS "PosScanSession_companyId_createdById_idx"
  ON "PosScanSession"("companyId", "createdById");
CREATE INDEX IF NOT EXISTS "PosScanSession_expiresAt_idx"
  ON "PosScanSession"("expiresAt");

CREATE TABLE IF NOT EXISTS "SuperAdminPackage" (
  "id" TEXT NOT NULL,
  "packageName" TEXT NOT NULL,
  "packageCode" TEXT,
  "price" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "billingCycle" TEXT NOT NULL DEFAULT 'Monthly',
  "maxUsers" INTEGER NOT NULL DEFAULT 1,
  "maxStores" INTEGER NOT NULL DEFAULT 1,
  "features" TEXT,
  "description" TEXT,
  "status" TEXT NOT NULL DEFAULT 'Active',
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SuperAdminPackage_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SuperAdminPackage_status_idx"
  ON "SuperAdminPackage"("status");
CREATE INDEX IF NOT EXISTS "SuperAdminPackage_packageCode_idx"
  ON "SuperAdminPackage"("packageCode");

CREATE TABLE IF NOT EXISTS "SuperAdminDomain" (
  "id" TEXT NOT NULL,
  "companyName" TEXT NOT NULL,
  "domain" TEXT NOT NULL,
  "provider" TEXT,
  "plan" TEXT,
  "sslStatus" TEXT NOT NULL DEFAULT 'Active',
  "renewalDate" TIMESTAMP(3),
  "status" TEXT NOT NULL DEFAULT 'Connected',
  "note" TEXT,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SuperAdminDomain_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SuperAdminDomain_status_idx"
  ON "SuperAdminDomain"("status");
CREATE INDEX IF NOT EXISTS "SuperAdminDomain_domain_idx"
  ON "SuperAdminDomain"("domain");
CREATE INDEX IF NOT EXISTS "SuperAdminDomain_renewalDate_idx"
  ON "SuperAdminDomain"("renewalDate");

CREATE TABLE IF NOT EXISTS "SuperAdminPurchaseTransaction" (
  "id" TEXT NOT NULL,
  "transactionNo" TEXT NOT NULL,
  "companyName" TEXT NOT NULL,
  "packageName" TEXT NOT NULL,
  "paymentMethod" TEXT,
  "amount" DECIMAL(12,2) NOT NULL DEFAULT 0,
  "currency" TEXT NOT NULL DEFAULT 'USD',
  "status" TEXT NOT NULL DEFAULT 'Paid',
  "purchaseDate" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "expiryDate" TIMESTAMP(3),
  "note" TEXT,
  "updatedById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SuperAdminPurchaseTransaction_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_status_idx"
  ON "SuperAdminPurchaseTransaction"("status");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_transactionNo_idx"
  ON "SuperAdminPurchaseTransaction"("transactionNo");
CREATE INDEX IF NOT EXISTS "SuperAdminPurchaseTransaction_purchaseDate_idx"
  ON "SuperAdminPurchaseTransaction"("purchaseDate");

CREATE TABLE IF NOT EXISTS "SuperAdminActivityLog" (
  "id" TEXT NOT NULL,
  "module" TEXT NOT NULL,
  "action" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "description" TEXT,
  "status" TEXT NOT NULL DEFAULT 'Success',
  "actorName" TEXT,
  "actorRole" TEXT,
  "ipAddress" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SuperAdminActivityLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_createdAt_idx"
  ON "SuperAdminActivityLog"("createdAt");
CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_module_action_idx"
  ON "SuperAdminActivityLog"("module", "action");
CREATE INDEX IF NOT EXISTS "SuperAdminActivityLog_status_idx"
  ON "SuperAdminActivityLog"("status");

CREATE TABLE IF NOT EXISTS "SuperAdminDeletedCompany" (
  "companyId" TEXT NOT NULL,
  "deletedById" TEXT,
  "deletedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "SuperAdminDeletedCompany_pkey" PRIMARY KEY ("companyId")
);

CREATE INDEX IF NOT EXISTS "SuperAdminDeletedCompany_deletedAt_idx"
  ON "SuperAdminDeletedCompany"("deletedAt");
