"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { hasPermission, permission } = require("../../src/middleware/permission.middleware");
const { PERMISSION_CATALOG } = require("../../src/modules/role/permission-catalog");
const finance = require("../../src/modules/role/permission-catalog.finance-advanced.v1.json");
const actions = require("../../src/modules/role/permission-catalog.action-groups.v1.json");
const access = require("../../src/docs/route-access.generated.json");
const keys = [...finance, ...actions].map(p => p.key);
const user = (...grants) => ({roleType:"STAFF",companyId:"company-a",role:{companyId:"company-a",status:true,permissions:grants.map(key=>({permission:{key}}))}});
test("new action catalog and generated route access are synchronized", () => {
  assert.equal(keys.length,62);
  assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,395);
  assert.equal(Object.keys(access).length,443);
  const known = new Set(PERMISSION_CATALOG.map(p=>p.key));
  for(const key of keys) assert.ok(known.has(key));
});
for(const key of keys) test(`independent backend/frontend capability: ${key}`, async () => {
  const {hasPermission: front} = await import("../../../frontend/src/utils/permissions.js");
  const module = key.split(".")[0];
  for(const grant of [...keys, "*", `${module}.*`, `${module}.manage`,`${module}.view`,`${module}.create`,`${module}.update`,`${module}.delete`,"products.view","hrm.attendance.manage","hrm.payroll.manage","finance.bank.manage"]) {
    const expected = [key,"*",`${module}.*`,`${module}.manage`].includes(grant);
    assert.equal(hasPermission(user(grant),key),expected,grant);
    assert.equal(front(key,user(grant)),expected,grant);
  }
  assert.equal(hasPermission(user(),key),false);
  assert.equal(front(key,user()),false);
  let status=0, called=false;
  const res={status(code){status=code;return this;},json(){return this;}};
  permission(key)({user:user()},res,()=>{called=true;});
  assert.equal(status,403);assert.equal(called,false);
});
test("employee templates contain only known, explicit non-platform grants",async()=>{
  const {ROLE_PRESETS}=await import("../../../frontend/src/pages/userManagement/rolePresets.js");
  const known=new Set(PERMISSION_CATALOG.map(p=>p.key));
  assert.equal(ROLE_PRESETS.length,11);
  for(const preset of ROLE_PRESETS) {
    assert.equal(new Set(preset.permissionKeys).size,preset.permissionKeys.length);
    for(const key of preset.permissionKeys) assert.ok(known.has(key)&&!key.includes("*")&&!key.startsWith("superadmin.")&&!key.startsWith("roles."),`${preset.id}: ${key}`);
  }
});
