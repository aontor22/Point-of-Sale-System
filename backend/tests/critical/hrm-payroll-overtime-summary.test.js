"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { payrollOvertimeSummary, getPayrollOvertimeSummary } = require("../../src/modules/hrm/payroll-overtime-summary.service");
const { calculateAttendance } = require("../../src/modules/hrm/attendance-calculation.service");
const { payrollMutation, lockEditablePayroll } = require("../../src/modules/hrm/payroll-mutation-guard.service");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");
const { createResponse, createNext } = require("../helpers/httpMocks");
const asOf = new Date("2026-12-03T00:00:00Z");
const args = { companyId: "tenant", payrollId: "payroll", asOf };
const shift = { startTime: "09:00", endTime: "18:00", breakMinutes: 60, lateGraceMinutes: 30, earlyCheckInMinutes: 30, maxLateCheckInMinutes: 120, earlyExitGraceMinutes: 0, maxLateCheckOutMinutes: 120 };
const base = { id: "payroll", employeeId: "emp", payrollMonth: "2026-11", paymentStatus: "PENDING", accountingStatus: "UNPOSTED" };
function record(id, day, extra = 60) {
  const workDate = `2026-11-${day}`, date = new Date(`${workDate}T00:00:00Z`);
  const checkIn = new Date(`${workDate}T03:00:00Z`), checkOut = new Date(+checkIn + (540 + extra)*60000);
  const c = calculateAttendance({ workDate, shift, timeZone:"Asia/Dhaka", checkIn, checkOut, asOf });
  return { id, date, checkIn, checkOut, status:c.status, calculationState:c.state, workMinutes:c.workMinutes, lateMinutes:c.lateMinutes, earlyExitMinutes:c.earlyExitMinutes, overtimeCandidateMinutes:c.overtimeCandidateMinutes, shiftSnapshot:{ version:1, workDate, shift, timeZone:"Asia/Dhaka", window:c.window } };
}
const approval = (id, candidateMinutes, approvedMinutes) => ({ id:`decision-${id}`, attendanceId:id, candidateMinutes, approvedMinutes, decision:approvedMinutes ? "APPROVED" : "REJECTED", decidedAt:new Date("2026-12-01T00:00:00Z") });
function fixture({ rows = [record("a","20",120),record("b","21"),record("c","22"),record("d","23",0)], decisions = [approval("a",120,90),approval("b",60,0)], payroll=base, employee=true } = {}) {
  const calls=[];
  const tx={payroll:{findFirst:async q=>{calls.push(["payroll",q]);return payroll;}},employee:{findFirst:async q=>{calls.push(["employee",q]);return employee?{id:"emp"}:null;}},attendance:{findMany:async q=>{calls.push(["attendance",q]);return rows;}},attendanceOvertimeDecision:{findMany:async q=>{calls.push(["decisions",q]);return decisions;}}};
  return {calls,db:{$transaction:async(fn,opts)=>{calls.push(["transaction",opts]);return fn(tx);}}};
}
test("approved monthly totals separate partial remainder, rejected and pending minutes without money",async()=>{
  const {db,calls}=fixture(); const r=await payrollOvertimeSummary(db,args);
  assert.deepEqual(r.summary,{candidateMinutes:240,approvedMinutes:90,rejectedMinutes:90,pendingMinutes:60,approvedRecords:1,rejectedRecords:1,pendingRecords:1});
  assert.equal(r.payable,false);assert.equal(r.reviewRequired,true);assert.equal(r.records[2].approvedMinutes,null);assert.equal(r.records[1].approvedMinutes,0);
  assert.equal(r.records.length,3);assert.equal(calls.length,5);assert.deepEqual(calls[0][1],{isolationLevel:"RepeatableRead"});
  assert.deepEqual(calls[4][1].where,{companyId:"tenant",employeeId:"emp",attendanceId:{in:["a","b","c","d"]}});assert.equal(calls[4][1].take,129);
  assert.equal("reason" in r.records[0],false);assert.equal("netSalary" in r.payroll,false);
});
test("complete final decisions are review-free while locked payroll remains display-only",async()=>{
  const r=await payrollOvertimeSummary(fixture({decisions:[approval("a",120,120),approval("b",60,0),approval("c",60,30)],payroll:{...base,accountingStatus:"ACCRUED"}}).db,args);
  assert.equal(r.summary.approvedMinutes,150);assert.equal(r.summary.pendingMinutes,0);assert.equal(r.reviewRequired,false);assert.equal(r.payrollLocked,true);assert.equal(r.payable,false);
});
test("missing, legacy and empty rows do not create approvals or infer absence",async()=>{
  const r=await payrollOvertimeSummary(fixture({rows:[{...record("a","20"),calculationState:null}],decisions:[]}).db,args);assert.equal(r.summary.approvedMinutes,0);assert.equal(r.reviewRequired,true);
  const f=fixture({rows:[],decisions:[]});const empty=await payrollOvertimeSummary(f.db,args);assert.equal(empty.reviewRequired,false);assert.equal(empty.records.length,0);assert.equal(f.calls.length,4);
});
test("mismatched, duplicate, foreign, malformed and future decisions fail closed",async()=>{
  for(const decisions of [[approval("a",119,90)],[approval("a",120,121)],[approval("z",60,60)],[approval("a",120,90),approval("a",120,90)],[{...approval("a",120,0),decision:"APPROVED"}],[{...approval("a",120,90),decidedAt:new Date("2027-01-01Z")}],[approval("d",0,0)]]){
    await assert.rejects(payrollOvertimeSummary(fixture({decisions}).db,args),{statusCode:409});
  }
});
test("unknown payroll, inconsistent employee and oversized month stop without reading decisions",async()=>{
  for(const [opts,statusCode] of [[{payroll:null},404],[{employee:false},409],[{rows:Array(129).fill(record("a","20"))},409]]){
    const f=fixture(opts);await assert.rejects(payrollOvertimeSummary(f.db,args),{statusCode});assert.ok(!f.calls.some(c=>c[0]==="decisions"));
  }
  const f=fixture();await assert.rejects(payrollOvertimeSummary(f.db,{...args,companyId:null}),{statusCode:403});assert.equal(f.calls.length,0);
});
test("HTTP summary uses authenticated company and stored month and disables caching",async()=>{
  const f=fixture({rows:[],decisions:[]});const p=require.resolve("../../src/config/prisma"),prior=require.cache[p];require.cache[p]={id:p,filename:p,loaded:true,exports:f.db};
  const res=createResponse(),next=createNext();
  try { await getPayrollOvertimeSummary({user:{companyId:"tenant"},params:{id:"payroll"},query:{companyId:"foreign",payrollMonth:"2099-01"}},res,next); }
  finally { if(prior)require.cache[p]=prior;else delete require.cache[p]; }
  assert.equal(res.statusCode,200);assert.equal(res.body.data.payroll.payrollMonth,"2026-11");assert.equal(next.calls.length,0);
  assert.equal(res.headers["cache-control"],"no-store");assert.equal(f.calls[1][1].where.companyId,"tenant");
});
function mutationFixture({ row={...base}, foreign=false, error }={}) {
  const calls=[];const tx={employee:{findFirst:async q=>{calls.push(["employee",q]);return foreign||q.where.id!=="emp"?null:{id:"emp"};}},$queryRawUnsafe:async(sql,...params)=>{calls.push(["query",sql,params]);return sql.startsWith("SELECT")?(row?[row]:[]):[{id:"payroll"}];},$executeRawUnsafe:async(sql,...params)=>{calls.push(["delete",sql,params]);return 1;}};
  const db={$transaction:async(fn,opts)=>{calls.push(["transaction",opts]);if(error)throw error;return fn(tx);}};
  const p=require.resolve("../../src/utils/cloudinaryEntityImage"),prior=require.cache[p];require.cache[p]={id:p,filename:p,loaded:true,exports:{}};
  let controller;try{controller=loadWithPrismaMock("src/modules/hrm/hrm.controller.js",db);}finally{if(prior)require.cache[p]=prior;else delete require.cache[p];}
  async function invoke(action,body={}){const res=createResponse(),next=createNext();await controller[action]({user:{companyId:"tenant",id:"actor"},params:{id:"payroll"},body},res,next);return next.calls[0]?.statusCode||res.statusCode;}
  return {calls,invoke,tx};
}
test("legacy create verifies tenant employee and keeps original financial payload",async()=>{
  const f=mutationFixture();assert.equal(await f.invoke("createPayroll",{employeeId:"emp",payrollMonth:"2026-11",basicSalary:20000,allowances:1000,deductions:123}),201);
  assert.deepEqual(f.calls[0][1],{isolationLevel:"Serializable"});assert.equal(f.calls[1][1].where.companyId,"tenant");assert.deepEqual(f.calls[2][2].slice(4,8),[20000,1000,123,20877]);
  const bad=mutationFixture();assert.equal(await bad.invoke("createPayroll",{employeeId:"foreign"}),404);assert.equal(bad.calls.length,2);
});
test("legacy update locks exact payroll before scoped employee validation and financial write",async()=>{
  const f=mutationFixture();assert.equal(await f.invoke("updatePayroll",{allowances:300}),200);
  assert.deepEqual(f.calls[0][1],{isolationLevel:"Serializable"});assert.match(f.calls[1][1],/FOR UPDATE$/);assert.deepEqual(f.calls[1][2],["payroll","tenant"]);assert.equal(f.calls[2][1].where.id,"emp");assert.match(f.calls[3][1],/^UPDATE/);assert.equal(f.calls[3][2][5],300);assert.equal(f.calls[3][2][7],null);
});
test("posted or journal-referenced rows cannot be updated or deleted",async()=>{
  for(const patch of [{accountingStatus:"ACCRUED"},{accountingStatus:"PAID"},{accrualJournalId:"journal"},{paymentJournalId:"payment"},{accruedAt:new Date()},{accountingPaidAt:new Date()}]){
    for(const action of ["updatePayroll","deletePayroll"]){const f=mutationFixture({row:{...base,...patch}});assert.equal(await f.invoke(action),409);assert.equal(f.calls.length,2);}
  }
});
test("unposted deletion locks row and foreign payroll or employee fails before writing",async()=>{
  const f=mutationFixture();assert.equal(await f.invoke("deletePayroll"),200);assert.match(f.calls[1][1],/FOR UPDATE$/);assert.equal(f.calls[2][0],"delete");
  const missing=mutationFixture({row:null});assert.equal(await missing.invoke("deletePayroll"),404);assert.equal(missing.calls.length,2);
  const foreign=mutationFixture();assert.equal(await foreign.invoke("updatePayroll",{employeeId:"foreign"}),404);assert.equal(foreign.calls.length,3);
});
test("Prisma and raw PostgreSQL transaction conflicts map to safe 409 without retry",async()=>{
  for(const err of [{code:"P2034"},{code:"P2002"},...['40001','40P01','23505'].map(code=>({code:"P2010",meta:{code}}))]){
    let n=0;await assert.rejects(payrollMutation({$transaction:async()=>{n++;throw err;}},()=>{}),{statusCode:409});assert.equal(n,1);
  }
  const unknown=new Error("other");await assert.rejects(payrollMutation({$transaction:async()=>{throw unknown;}},()=>{}),e=>e===unknown);
});
test("driver adapter SQLSTATE and exact Prisma P2010 diagnostic map to safe conflict",async()=>{
  for(const code of ["23505","40001","40P01"]){
    for(const err of [
      {code},
      {code:"P2010",meta:{driverAdapterError:{cause:{originalCode:code}}}},
      {code:"P2010",meta:{driverAdapterError:{cause:{code}}}},
      {code:"P2010",cause:{originalCode:code}},
      {code:"P2010",meta:{code:"N/A"},message:`Invalid raw invocation\n\nRaw query failed. Code: \`${code}\`. Message: \`QA error\``},
    ]){
      let attempts=0;
      await assert.rejects(payrollMutation({$transaction:async()=>{attempts++;throw err;}},()=>{}),{statusCode:409,message:"Payroll changed concurrently or already exists; refresh and retry"});
      assert.equal(attempts,1);
    }
  }
  const numeric={code:"P2010",meta:{code:23505}};
  await assert.rejects(payrollMutation({$transaction:async()=>{throw numeric;}},()=>{}),{statusCode:409});
});
test("payroll create and update map observed raw duplicate error without exposing database details",async()=>{
  const raw=Object.assign(new Error('Invalid `prisma.$queryRawUnsafe()` invocation:\n\nRaw query failed. Code: `23505`. Message: `duplicate key value violates unique constraint "Payroll_companyId_employeeId_payrollMonth_key"`'),{code:"P2010"});
  for(const action of ["createPayroll","updatePayroll"]){
    const f=mutationFixture({error:raw});
    assert.equal(await f.invoke(action,{employeeId:"emp",payrollMonth:"2026-11"}),409);
    assert.equal(f.calls.length,1);
  }
  for(const err of [
    {code:"P2010",meta:{code:"23503"},message:raw.message},
    {code:"P2010",meta:{driverAdapterError:{cause:{originalCode:"42703"}}},message:raw.message},
    {code:"P2010",message:"column 23505 does not exist"},
    {code:"P2010",message:"Raw query failed. Code: `23503`. Message: `23505`"},
    {code:"P2022",message:raw.message},
    Object.assign(new Error("unrelated"),{statusCode:404}),
  ]){
    await assert.rejects(payrollMutation({$transaction:async()=>{throw err;}},()=>{}),e=>e===err);
  }
});
test("row lock and new route permissions match the existing finance and API contracts",async()=>{
  const tx=mutationFixture().tx;assert.equal((await lockEditablePayroll(tx,"tenant","payroll","Locked")).id,"payroll");
  const fs=require("node:fs"),p=require("node:path");const read=n=>fs.readFileSync(p.resolve(__dirname,"../../src/modules",n),"utf8");
  assert.ok(read("hrm/hrm.routes.js").includes('router.get("/payroll/:id/overtime-summary", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), getPayrollOvertimeSummary)'));
  assert.match(read("finance/planning.service.js"),/const accruePayroll = .*runSerializable/);assert.match(read("finance/planning.service.js"),/const payPayroll = .*runSerializable/);
  assert.ok(require("../../src/docs/api.docs").paths["/hrm/payroll/{id}"].put.responses["409"]);
  assert.ok(require("../../src/docs/api.docs").paths["/hrm/payroll"].post.responses["409"]);
});
