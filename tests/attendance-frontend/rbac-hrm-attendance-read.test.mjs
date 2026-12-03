import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {hasPermission,canAccessPath,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {REVIEW_READ,REVIEW_WRITE} from '../../frontend/src/utils/attendanceReview.js';
const actor=(...permissions)=>({roleType:'MANAGER',companyId:'c',permissions});const view='hrm.attendance.view';const manage='hrm.attendance.manage';
test('attendance read-only route and mutation rights are distinct',()=>{
 assert.equal(canAccessPath('/hrm/attendance',actor(view)),true);for(const key of ['hrm.view',manage,'hrm.employees.view'])assert.equal(canAccessPath('/hrm/attendance',actor(key)),false);
 for(const p of ['/hrm/employees','/hrm/leaves','/hrm/payroll','/hrm/departments'])assert.equal(canAccessPath(p,actor(view)),false);
 assert.equal(hasPermission(manage,actor(view)),false);assert.equal(getPermissionForUiAction('view','/hrm/attendance'),view);for(const a of ['create','update','delete'])assert.equal(getPermissionForUiAction(a,'/hrm/attendance'),`hrm.attendance.${a}`);
});
test('read-only UI explicitly protects writes and uses minimal options',()=>{
 const page=readFileSync(new URL('../../frontend/src/pages/hrm/Attendance.jsx',import.meta.url),'utf8');assert.match(page,/getAttendanceOptions\(\)/);assert.doesNotMatch(page,/getHrmOptions/);assert.match(page,/permission="hrm.attendance.create"/);for(const action of ['create','update','delete'])assert.ok(page.includes(`if (!can("hrm.attendance.${action}")`));for(const action of ['update','delete'])assert.ok(page.includes(`{can("hrm.attendance.${action}") && !r.details.protected`));
 assert.deepEqual(REVIEW_READ,[view,'hrm.payroll.view']);assert.deepEqual(REVIEW_WRITE,[...REVIEW_READ,manage,'hrm.payroll.manage']);
});
