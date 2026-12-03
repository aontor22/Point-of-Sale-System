import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {canAccessPath, canAccessMyAttendance, filterSidebarSections} from '../../frontend/src/utils/permissions.js';
const user={id:'u',companyId:'c',employeeId:'emp',roleType:'CASHIER',permissions:[],subscription:{allowed:true,entitlements:{features:['hrm']}}};
const sidebar=[{title:'HRM',items:[{name:'Attendance',path:'/hrm/attendance'},{name:'Employees',path:'/hrm/employees'},{name:'My Attendance',path:'/hrm/my-attendance'}]}];
test('linked tenant cashier sees only self-attendance without admin permissions',()=>{
 assert.equal(canAccessMyAttendance(user),true);assert.equal(canAccessPath('/hrm/my-attendance',user),true);
 assert.deepEqual(filterSidebarSections(sidebar,user)[0].items.map(x=>x.name),['My Attendance']);
});
test('unlinked, global and plan-blocked users cannot access self-attendance',()=>{
 for(const patch of [{employeeId:null},{companyId:null},{roleType:'SUPER_ADMIN'},{subscription:{allowed:false}},{subscription:{allowed:true,entitlements:{features:['pos']}}}])assert.equal(canAccessMyAttendance({...user,...patch}),false);
});
test('link dialog uses explicit selection and optimistic first-link guard; no user creation or role mutation',()=>{
 const s=readFileSync(new URL('../../frontend/src/pages/userManagement/EmployeeLinkDialog.jsx',import.meta.url),'utf8');
 assert.match(s,/updateUser\(user.id, \{ employeeId: selected.id, expectedEmployeeId: null \}\)/);
 assert.match(s,/!selected \|\| !confirmed/);assert.match(s,/item.companyId === user.companyId/);assert.match(s,/limit: 20/);assert.doesNotMatch(s,/createUser\(/);
});
