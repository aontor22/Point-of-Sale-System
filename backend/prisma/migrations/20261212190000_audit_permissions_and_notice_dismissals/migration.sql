BEGIN;
SET LOCAL lock_timeout = '5s';
SET LOCAL statement_timeout = '60s';
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'settings', 'audit.view', 'settings.audit.view', 'View audit configuration', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'settings', 'audit.update', 'settings.audit.update', 'Update audit configuration', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'auditLogs', 'prune', 'auditLogs.prune', 'Prune audit logs by retention age', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
WITH grants AS (
  SELECT rp."roleId", array_agg(p."key") AS keys
  FROM "RolePermission" rp JOIN "Permission" p ON p."id" = rp."permissionId" GROUP BY rp."roleId"
), desired AS (
  SELECT g."roleId", v.key FROM grants g CROSS JOIN LATERAL (VALUES
    ('settings.audit.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('settings.audit.update', g.keys && ARRAY['settings.update','settings.*','settings.manage','*']),
    ('auditLogs.view', g.keys && ARRAY['settings.view','settings.*','settings.manage','*']),
    ('auditLogs.delete', g.keys && ARRAY['settings.*','settings.manage','*']),
    ('auditLogs.prune', g.keys && ARRAY['auditLogs.delete','auditLogs.*','auditLogs.manage','settings.*','settings.manage','*'])
  ) AS v(key, allowed) WHERE v.allowed
), inserted AS (
  INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
  SELECT gen_random_uuid()::text, d."roleId", p."id" FROM desired d JOIN "Permission" p ON p."key" = d.key
  ON CONFLICT ("roleId", "permissionId") DO NOTHING RETURNING "roleId"
)
UPDATE "User" SET "authVersion" = "authVersion" + 1 WHERE "roleId" IN (SELECT "roleId" FROM inserted);

-- Shared notices are never mutated by a recipient. Dismissal is scoped to
-- the authenticated recipient and their current company (empty string = platform).
CREATE TABLE "UserNotificationDismissal" (
  "notificationId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "scopeKey" TEXT NOT NULL,
  "dismissedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UserNotificationDismissal_pkey" PRIMARY KEY ("notificationId", "userId", "scopeKey"),
  CONSTRAINT "UserNotificationDismissal_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "UserNotification"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "UserNotificationDismissal_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "UserNotificationDismissal_userId_scopeKey_idx" ON "UserNotificationDismissal"("userId", "scopeKey");
-- This table is server-only, never directly accessible through Supabase REST.
ALTER TABLE "UserNotificationDismissal" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "UserNotificationDismissal" FROM PUBLIC;
DO $$ DECLARE role_name TEXT; BEGIN
  FOREACH role_name IN ARRAY ARRAY['anon','authenticated','service_role'] LOOP
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname=role_name) THEN
      EXECUTE format('REVOKE ALL ON TABLE "UserNotificationDismissal" FROM %I', role_name);
    END IF;
  END LOOP;
END $$;
COMMIT;
