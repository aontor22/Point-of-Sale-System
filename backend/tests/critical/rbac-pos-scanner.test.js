const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { canUseScanSession } = require("../../src/modules/pos/scan-session-access");
const session = { companyId: "c", createdById: "u", creatorAuthVersion: 7 };
const user = { id: "u", companyId: "c", authVersion: 7, status: "ACTIVE", roleType: "CASHIER", company: { status: true }, role: { companyId: "c", status: true, permissions: [{ permission: { key: "pos.view" } }] } };
test("scanner permission is bound to active original company, user and auth version", () => {
  assert.equal(canUseScanSession(session,user),true);
  for (const changed of [{id:"another"},{companyId:"other"},{authVersion:8},{status:"INACTIVE"},{company:{status:false}},{company:null},{role:null},{role:{...user.role,status:false}},{role:{...user.role,companyId:"other"}},{role:{...user.role,permissions:[{permission:{key:"pos.create"}}]}}]) assert.equal(canUseScanSession(session,{...user,...changed}),false,JSON.stringify(changed));
  for (const changed of [{creatorAuthVersion:null},{creatorAuthVersion:undefined},{creatorAuthVersion:-1},{createdById:null},{companyId:null}]) assert.equal(canUseScanSession({...session,...changed},user),false);
  assert.equal(canUseScanSession(session,null),false);
});
test("scanner supports legitimate POS broad grants but no unrelated permission", () => {
  for (const key of ["pos.view","pos.manage","pos.*","*"]) assert.equal(canUseScanSession(session,{...user,role:{...user.role,permissions:[{permission:{key}}]}}),true);
  assert.equal(canUseScanSession(session,{...user,role:{...user.role,permissions:[{permission:{key:"sales.view"}}]}}),false);
});
test("scanner migration is additive, public submission rechecks creator at write, and routes retain view guards", () => {
  const root=path.resolve(__dirname,"../..");
  const read=p=>fs.readFileSync(path.join(root,p),"utf8");
  assert.match(read("prisma/migrations/20261203160000_bind_pos_scanner_creator_version/migration.sql"),/ADD COLUMN "creatorAuthVersion" INTEGER;/);
  const s=read("src/modules/pos/pos.controller.js");
  assert.match(s,/const creator = session.createdById[\s\S]*?canUseScanSession\(session, creator\)[\s\S]*?posScanSession.updateMany\(/);
  assert.match(s,/createdBy: \{ is: \{ id: session.createdById, companyId: session.companyId, status: "ACTIVE", authVersion: session.creatorAuthVersion/);
  assert.match(s,/if \(saved.count !== 1\)/);
  assert.equal((read("src/modules/pos/pos.routes.js").match(/permission\("pos.view"\), (?:create|get|close)PosScanSession/g)||[]).length,3);
});
