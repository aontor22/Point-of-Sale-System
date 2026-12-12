import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const s=readFileSync(new URL('../../frontend/src/pages/userManagement/Users.jsx',import.meta.url),'utf8');
test('generic user form cannot choose platform role type and disables unauthorized role assignment',()=>{
 assert.match(s,/const ROLE_TYPES = \["ADMIN", "MANAGER", "CASHIER", "STAFF", "SUPERVISOR"\]/);
 assert.match(s,/const canAssignRole = can\("roles.assign"\)/);
 assert.match(s,/<Select disabled=\{!canAssignRole\} value=\{form.roleId/);
 assert.match(s,/role.status !== false \|\| role.id === form.roleId/);
 assert.match(s,/STATUS_OPTIONS.filter\(status => !editingUser \|\| status === editingUser.status \|\| can\(status === "ACTIVE"/);
});
test('protected account actions hidden but ordinary employee linking still available',()=>{
 assert.match(s,/const canManageTarget = user => user.id !== currentUser\?\.id && !user.isCompanyOwner && user.roleType !== "SUPER_ADMIN"/);
 assert.match(s,/canUpdate && canManageTarget\(user\) && can\("hrm.employees.view"\) && can\("hrm.employees.update"\)/);
 assert.match(s,/canDelete && canManageTarget\(user\)/);
 assert.match(s,/setLinkingUser\(user\)/);
});
