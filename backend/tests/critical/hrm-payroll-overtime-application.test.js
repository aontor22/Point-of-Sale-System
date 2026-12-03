"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { publicPayroll, moneyQuote, validateAppliedPayroll, assertAppliedOvertimeReadyForAccrual, getApplication, quoteApplication, applyOvertime } = require("../../src/modules/hrm/payroll-overtime-application.service");
const { lockEditablePayroll } = require("../../src/modules/hrm/payroll-mutation-guard.service");
const { calculateAttendance } = require("../../src/modules/hrm/attendance-calculation.service");
const asOf = new Date("2026-12-03T00:00:00Z");
const args = { companyId:"tenant", payrollId:"payroll", actorId:"reviewer", authVersion:1, asOf };
const base = { id:"payroll",companyId:"tenant",employeeId:"emp",payrollMonth:"2026-11",paymentStatus:"PENDING",accountingStatus:"UNPOSTED",basicSalary:"20000.00",allowances:"1000.00",deductions:"123.00",netSalary:"20877.00",overtimeApplication:null };
const shift = { startTime:"09:00",endTime:"18:00",breakMinutes:60,lateGraceMinutes:30,earlyCheckInMinutes:30,maxLateCheckInMinutes:120,earlyExitGraceMinutes:0,maxLateCheckOutMinutes:120 };
function record(id,day,extra=60){
  const workDate=`2026-11-${day}`, date=new Date(`${workDate}T00:00:00Z`),checkIn=new Date(`${workDate}T03:00:00Z`),checkOut=new Date(+checkIn+(540+extra)*60000);
  const c=calculateAttendance({workDate,shift,timeZone:"Asia/Dhaka",checkIn,checkOut,asOf});
  return {id,date,checkIn,checkOut,status:c.status,calculationState:c.state,workMinutes:c.workMinutes,lateMinutes:c.lateMinutes,earlyExitMinutes:c.earlyExitMinutes,overtimeCandidateMinutes:c.overtimeCandidateMinutes,shiftSnapshot:{version:1,workDate,shift,timeZone:"Asia/Dhaka",window:c.window}};
}
function decision(id,candidateMinutes,approvedMinutes){return {id:`decision-${id}`,attendanceId:id,candidateMinutes,approvedMinutes,decision:approvedMinutes?"APPROVED":"REJECTED",decidedAt:new Date("2026-12-01T00:00:00Z")};}
function fixture(opts={}){
  let row=opts.row===null?null:{...base,...opts.row};
  let rows=opts.rows||[record("a","20",120),record("b","21"),record("c","22")];
  let decisions=opts.decisions||[decision("a",120,90),decision("b",60,0),decision("c",60,60)];
  let actor=Object.hasOwn(opts,"actor")?opts.actor:{id:"reviewer",employeeId:null};
  const calls=[];
  const tx={
    $queryRawUnsafe:async(sql,...params)=>{calls.push(["lock",sql,params]);return row?[row]:[];},
    payroll:{findFirst:async q=>{calls.push(["payroll",q]);return row;},updateMany:async q=>{calls.push(["update",q]);if(opts.updateCount===0)return {count:0};row={...row,...q.data};return {count:1};}},
    employee:{findFirst:async q=>{calls.push(["employee",q]);return opts.foreign?null:{id:"emp"};}},
    user:{findFirst:async q=>{calls.push(["actor",q]);return actor;}},
    attendance:{findMany:async q=>{calls.push(["attendance",q]);return rows;}},
    attendanceOvertimeDecision:{findMany:async q=>{calls.push(["decisions",q]);return decisions;}}
  };
  return {tx,calls,db:{$transaction:async(fn,opt)=>{calls.push(["tx",opt]);if(opts.error)throw opts.error;return fn(tx);}},get row(){return row;},set row(v){row=v;},set decisions(v){decisions=v;},set rows(v){rows=v;}};
}
const quote=(f,rate="150.00",overrides={})=>quoteApplication(f.db,{...args,...overrides,body:{hourlyRate:rate}});
const body=(q,patch={})=>({hourlyRate:q.quote.hourlyRate,quoteToken:q.quoteToken,reason:"Verified approved overtime",confirmBaseExcludesOvertime:true,...patch});
const apply=(f,q,patch={},overrides={})=>applyOvertime(f.db,{...args,...overrides,body:body(q,patch)});
const writes=f=>f.calls.filter(c=>c[0]==="update");
test("exact decimal minor-unit arithmetic and one half-up rounding",()=>{
  const q=moneyQuote(base,150,"150.00"); assert.equal(q.overtimeAmount,"375.00");assert.deepEqual(q.result,{basicSalary:"20000.00",allowances:"1375.00",deductions:"123.00",netSalary:"21252.00"});
  assert.equal(moneyQuote(base,30,"0.01").overtimeAmount,"0.01");assert.equal(moneyQuote(base,1,"1.00").overtimeAmount,"0.02");
  assert.equal(moneyQuote(base,61,"10.01").overtimeAmount,"10.18");
});
test("rejects invalid rates, precision, negative and unbalanced base, overflow and rounded zero",()=>{
  for(const rate of [0,150,"0","-1","1e2","1.001","01"," 2","10000000.00","Infinity",null]) assert.throws(()=>moneyQuote(base,60,rate),{statusCode:400});
  for(const b of [{...base,netSalary:"20876.99"},{...base,deductions:"-1"},{...base,allowances:"0.001"},{...base,basicSalary:"9999999999.99",allowances:"0",deductions:"0",netSalary:"9999999999.99"}]) assert.throws(()=>moneyQuote(b,60,"1"),{statusCode:409});
  assert.throws(()=>moneyQuote(base,1,"0.01"),{statusCode:409});assert.throws(()=>moneyQuote(base,0,"10"),{statusCode:409});
});
test("quote is scoped, read-only and uses approved minutes only",async()=>{
  const f=fixture();const q=await quote(f);assert.equal(q.quote.approvedMinutes,150);assert.equal(q.quote.evidence.summary.rejectedMinutes,90);assert.equal(q.quote.overtimeAmount,"375.00");assert.match(q.quoteToken,/^[a-f0-9]{64}$/);assert.equal(writes(f).length,0);
  assert.deepEqual(f.calls[0][1],{isolationLevel:"RepeatableRead"});assert.deepEqual(f.calls[1][1].where,{id:"payroll",companyId:"tenant"});
  assert.equal((await quote(f,"150")).quoteToken,q.quoteToken);
});
test("quote rejects incomplete review, empty month, open month and locked accounting or payment state",async()=>{
  for(const opts of [{decisions:[]},{rows:[],decisions:[]},{rows:[{...record("a","20"),calculationState:null}],decisions:[]},{row:{accountingStatus:"ACCRUED"}},{row:{paymentStatus:"PAID"}},{row:{accrualJournalId:"journal"}},{row:{paymentDate:new Date()}},{row:{overtimeApplication:{version:1}}}]){const f=fixture(opts);await assert.rejects(quote(f),{statusCode:409});assert.equal(writes(f).length,0);}
  await assert.rejects(quote(fixture(),"150",{asOf:new Date("2026-11-30T23:59:59Z")}),{statusCode:409});
});
test("apply revalidates quote and stores exact financial snapshot once under serializable row lock",async()=>{
  const f=fixture();const q=await quote(f);const r=await apply(f,q);assert.equal(r.created,true);assert.equal(f.row.netSalary,"21252.00");assert.equal(f.row.allowances,"1375.00");assert.equal(f.row.deductions,base.deductions);assert.equal(f.row.basicSalary,base.basicSalary);
  assert.equal(r.application.appliedById,"reviewer");assert.equal(r.application.appliedAt,asOf.toISOString());assert.equal(r.application.reason,"Verified approved overtime");assert.equal(writes(f).length,1);assert.deepEqual(f.calls.find(c=>c[0]==="lock")[2],["payroll","tenant"]);assert.match(f.calls.find(c=>c[0]==="lock")[1],/FOR UPDATE$/);assert.ok(f.calls.some(c=>c[0]==="tx"&&c[1].isolationLevel==="Serializable"));
  assert.deepEqual((await getApplication(f.db,args)).application,r.application);assert.equal((await getApplication(f.db,args)).editable,false);
});
test("exact replay after accounting status change is read-only; different actor, rate, reason and token rejected",async()=>{
  const f=fixture();const q=await quote(f);await apply(f,q);f.row={...f.row,accountingStatus:"PAID",paymentStatus:"PAID"};assert.equal((await apply(f,q)).created,false);assert.equal(writes(f).length,1);
  for(const patch of [{hourlyRate:"151"},{reason:"Changed"},{quoteToken:"0".repeat(64)}])await assert.rejects(apply(f,q,patch),{statusCode:409});
  const g=fixture({row:f.row,actor:{id:"other",employeeId:null}});await assert.rejects(apply(g,q,{}, {actorId:"other"}),{statusCode:409});assert.equal(writes(g).length,0);
});
test("stale base or decisions and unconfirmed client data cannot modify payroll",async()=>{
  const f=fixture();const q=await quote(f);f.row={...f.row,allowances:"1100.00",netSalary:"20977.00"};await assert.rejects(apply(f,q),{statusCode:409});
  f.row={...base};f.decisions=[decision("a",120,60),decision("b",60,0),decision("c",60,60)];await assert.rejects(apply(f,q),{statusCode:409});
  for(const patch of [{confirmBaseExcludesOvertime:false},{reason:" "},{reason:"a\nb"},{netSalary:999},{employeeId:"foreign"}])await assert.rejects(apply(f,q,patch),{statusCode:400});assert.equal(writes(f).length,0);
});
test("company, employee, actor and auth version fail closed",async()=>{
  for(const [opt,status] of [[{row:null},404],[{foreign:true},409],[{actor:null},403],[{actor:{id:"reviewer",employeeId:"emp"}},403]]){const f=fixture(opt);const q=await quote(fixture());await assert.rejects(apply(f,q),{statusCode:status});assert.equal(writes(f).length,0);}
  const f=fixture();const q=await quote(f);await assert.rejects(apply(f,q,{}, {companyId:null}),{statusCode:403});await assert.rejects(apply(f,q,{}, {authVersion:null}),{statusCode:403});assert.equal(writes(f).length,0);
});
test("serializable conflict and zero-row write stop without retry",async()=>{
  const q=await quote(fixture());await assert.rejects(apply(fixture({error:{code:"P2034"}}),q),{statusCode:409});await assert.rejects(apply(fixture({updateCount:0}),q),{statusCode:409});
});
test("snapshot integrity survives JSONB key ordering and rejects altered totals or identities",async()=>{
  const f=fixture();await apply(f,await quote(f));const sort=v=>Array.isArray(v)?v.map(sort):v&&typeof v==="object"?Object.fromEntries(Object.keys(v).sort().reverse().map(k=>[k,sort(v[k])])):v;
  assert.equal(validateAppliedPayroll({...f.row,overtimeApplication:sort(f.row.overtimeApplication)}).quote.overtimeAmount,"375.00");
  for(const patch of [{netSalary:"21252.01"},{employeeId:"other"},{payrollMonth:"2026-10"},{overtimeApplication:{...f.row.overtimeApplication,quoteToken:"0".repeat(64)}}])assert.throws(()=>validateAppliedPayroll({...f.row,...patch}),{statusCode:409});
  assert.equal(validateAppliedPayroll(base),null);
});
test("finance accrual rechecks reviewed decisions and applied salary; legacy remains unchanged",async()=>{
  const f=fixture();await apply(f,await quote(f));await assertAppliedOvertimeReadyForAccrual(f.tx,f.row,asOf);
  f.rows=[record("a","20",120),record("b","21"),record("c","22"),record("d","23")];await assert.rejects(assertAppliedOvertimeReadyForAccrual(f.tx,f.row,asOf),{statusCode:409});
  const g=fixture();await assertAppliedOvertimeReadyForAccrual(g.tx,base,asOf);assert.equal(g.calls.length,0);
});
test("applied payroll cannot use legacy edit/delete guard; existing unposted record remains editable",async()=>{
  const f=fixture();await lockEditablePayroll(f.tx,"tenant","payroll","locked");await apply(f,await quote(f));await assert.rejects(lockEditablePayroll(f.tx,"tenant","payroll","locked"),{statusCode:409});
});
test("migration, schema, permissions, backup and finance integration preserve explicit applied history",()=>{
  const root=path.resolve(__dirname,"../../");const read=n=>fs.readFileSync(path.join(root,n),"utf8");const sql=read("prisma/migrations/20261202090000_add_payroll_overtime_application/migration.sql");assert.match(sql,/ADD COLUMN "overtimeApplication" JSONB/);assert.match(sql,/BEFORE UPDATE OR DELETE ON "Payroll"/);assert.match(sql,/IS DISTINCT FROM ROW/);assert.match(read("prisma/schema.prisma"),/overtimeApplication Json\?/);
  const r=read("src/modules/hrm/hrm.routes.js");assert.match(r,/router\.post\("\/payroll\/:id\/overtime-application", auth, permission\("hrm.payroll.view"\), permission\("hrm.attendance.view"\), permission\("hrm.payroll.manage"\), permission\("hrm.attendance.manage"\)/);
  const finance=read("src/modules/finance/planning.service.js");assert.match(finance,/await assertAppliedOvertimeReadyForAccrual\(tx, payroll, new Date\(\)\)/);assert.match(finance,/const application = validateAppliedPayroll\(payroll\)/);assert.match(read("src/modules/backup/backup.controller.js"),/prisma\.payroll\.findMany\(\{\s*where: \{ companyId \}/);
  const docs=require("../../src/docs/api.docs");assert.ok(docs.paths["/hrm/payroll/{id}/overtime-application"].post.responses["409"]);assert.ok(docs.paths["/hrm/payroll/{id}/overtime-application/quote"].post);
});

test("general payroll API rows expose only applied indicator, not private review evidence",()=>{
  const r=publicPayroll({...base,overtimeApplication:{reason:"private reason",quote:{evidence:["private decision"]}}});
  assert.equal(r.overtimeApplied,true);assert.equal("overtimeApplication" in r,false);assert.equal(r.netSalary,base.netSalary);assert.equal(publicPayroll(base).overtimeApplied,false);
  const hrm=fs.readFileSync(path.resolve(__dirname,"../../src/modules/hrm/hrm.controller.js"),"utf8");assert.match(hrm,/\.\.\.publicPayroll\(row\)/);
});
