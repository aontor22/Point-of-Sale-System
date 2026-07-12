-- CreateTable
CREATE TABLE IF NOT EXISTS "AuditLog" (
    "id" TEXT NOT NULL,
    "companyId" TEXT,
    "userId" TEXT,
    "userName" TEXT,
    "roleName" TEXT,
    "module" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "method" TEXT,
    "path" TEXT,
    "status" TEXT NOT NULL DEFAULT 'SUCCESS',
    "statusCode" INTEGER,
    "entityType" TEXT,
    "entityId" TEXT,
    "description" TEXT,
    "ipAddress" TEXT,
    "userAgent" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}'::jsonb,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "AuditLog_companyId_createdAt_idx" ON "AuditLog"("companyId", "createdAt");
CREATE INDEX IF NOT EXISTS "AuditLog_companyId_module_idx" ON "AuditLog"("companyId", "module");
CREATE INDEX IF NOT EXISTS "AuditLog_companyId_action_idx" ON "AuditLog"("companyId", "action");
CREATE INDEX IF NOT EXISTS "AuditLog_userId_createdAt_idx" ON "AuditLog"("userId", "createdAt");

-- Seed audit-log permissions without changing existing role assignments.
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
('perm-audit-logs-view', 'Audit Logs', 'View', 'auditLogs.view', 'View audit logs', CURRENT_TIMESTAMP),
('perm-audit-logs-delete', 'Audit Logs', 'Delete', 'auditLogs.delete', 'Delete audit logs', CURRENT_TIMESTAMP),
('perm-audit-logs-export', 'Audit Logs', 'Export', 'auditLogs.export', 'Export audit logs', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
