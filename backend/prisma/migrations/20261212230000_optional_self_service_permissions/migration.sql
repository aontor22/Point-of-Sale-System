BEGIN;
INSERT INTO "Permission" ("id", "module", "action", "key", "description", "createdAt") VALUES
  (gen_random_uuid()::text, 'messages', 'view', 'messages.view', 'Master access to own messages', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'messages', 'read', 'messages.read', 'Mark received messages as read', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'messages', 'delete', 'messages.delete', 'Delete a message for both participants', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'messages', 'send-self', 'messages.send-self', 'Send a note to yourself', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'messages', 'send-others', 'messages.send-others', 'Send messages and view eligible recipient directory', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'profile', 'update', 'profile.update', 'Edit own profile information and avatar', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'attendanceSelf', 'register', 'attendanceSelf.register', 'Register own attendance passkey', CURRENT_TIMESTAMP),
  (gen_random_uuid()::text, 'attendanceSelf', 'punch', 'attendanceSelf.punch', 'Record own passkey attendance', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;
-- Retain existing self-edit and attendance workflows for existing role holders.
INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT gen_random_uuid()::text, r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE p."module" IN ('profile','attendanceSelf')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
-- Optional messaging is default-off except protected company administrators/owner roles.
INSERT INTO "RolePermission" ("id", "roleId", "permissionId")
SELECT gen_random_uuid()::text, r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE r."companyId" IS NOT NULL AND p."module" = 'messages'
AND ((r."isSystem" = true AND r."slug" = 'admin') OR EXISTS (
 SELECT 1 FROM "Company" c JOIN "User" u ON u."id" = c."ownerUserId" WHERE c."id" = r."companyId" AND u."roleId" = r."id"))
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
UPDATE "User" SET "authVersion" = "authVersion" + 1;
COMMIT;
