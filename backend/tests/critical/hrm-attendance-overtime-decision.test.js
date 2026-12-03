"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { overtimeDecision, validateDecision, createOvertimeDecision } = require("../../src/modules/hrm/attendance-overtime-decision.service");
const { calculateAttendance } = require("../../src/modules/hrm/attendance-calculation.service");
const { createResponse, createNext } = require("../helpers/httpMocks");
const asOf = new Date("2026-12-03T00:00:00Z");
const shift = { startTime:"09:00",endTime:"18:00",breakMinutes:60,lateGraceMinutes:30,earlyCheckInMinutes:30,maxLateCheckInMinutes:120,earlyExitGraceMinutes:0,maxLateCheckOutMinutes:120 };
const args = { companyId:"tenant",attendanceId:"att",actorId:"reviewer",authVersion:0,asOf };
const body = { decision:"APPROVED",approvedMinutes:45,reason:"Reviewed actual working time" };
function fixture({ change = {}, actor = {id:"reviewer",employeeId:null}, missing = false, missingEmployee = false, error } = {}) {
  const date = new Date("2026-11-30T00:00:00Z"), checkIn = new Date("2026-11-30T03:00:00Z"), checkOut = new Date("2026-11-30T13:00:00Z");
  const r=calculateAttendance({workDate:"2026-11-30",shift,timeZone:"Asia/Dhaka",checkIn,checkOut,asOf});
  const row={id:"att",companyId:"tenant",employeeId:"emp",date,checkIn,checkOut,status:r.status,calculationState:r.state,workMinutes:r.workMinutes,lateMinutes:r.lateMinutes,earlyExitMinutes:r.earlyExitMinutes,overtimeCandidateMinutes:r.overtimeCandidateMinutes,shiftSnapshot:{version:1,workDate:"2026-11-30",shift,timeZone:"Asia/Dhaka",window:r.window},...change};
  const calls=[]; let saved=null;
  const tx={attendance:{findFirst:async q=>{calls.push(["attendance",q]);return missing?null:row;}},employee:{findFirst:async q=>{calls.push(["employee",q]);return missingEmployee?null:{id:"emp"};}},user:{findFirst:async q=>{calls.push(["actor",q]);return actor;}},attendanceOvertimeDecision:{findFirst:async q=>{calls.push(["decision",q]);return saved;},create:async q=>{calls.push(["create",q]);if(error)throw Object.assign(new Error("conflict"),{code:error});return saved={id:"decision",...q.data};}}};
  return {row,calls,db:{$transaction:async(fn,opts)=>{calls.push(["transaction",opts]);return fn(tx);}},saved:()=>saved};
}
test("decision input rejects unknown identity, timestamps, money, invalid minutes and blank reason",()=>{
  for(const bad of [null,[],{...body,companyId:"foreign"},{...body,amount:100},{...body,asOf:"future"},{...body,approvedMinutes:"45"},{...body,approvedMinutes:1.5},{...body,approvedMinutes:0},{...body,approvedMinutes:721},{...body,decision:"REJECTED"},{...body,reason:" "},{...body,reason:"x".repeat(501)},{...body,reason:"a\nb"}]) assert.throws(()=>validateDecision(bad),{statusCode:400});
  assert.equal(validateDecision({...body,reason:"  valid  "}).reason,"valid");
});
test("read is tenant and employee scoped, repeatable and nonpayable",async()=>{
  const f=fixture();const result=await overtimeDecision(f.db,args);assert.equal(result.record.overtimeCandidateMinutes,60);assert.equal(result.eligible,true);assert.equal(result.decision,null);assert.equal(result.payable,false);assert.deepEqual(f.calls[0],["transaction",{isolationLevel:"RepeatableRead"}]);assert.deepEqual(f.calls[1][1].where,{id:"att",companyId:"tenant"});assert.deepEqual(f.calls[2][1].where,{id:"emp",companyId:"tenant"});assert.deepEqual(f.calls[3][1].where,{attendanceId:"att",companyId:"tenant",employeeId:"emp"});assert.equal(f.saved(),null);
});
test("partial approval persists exact candidate, server reviewer and timestamp without changing attendance",async()=>{
  const f=fixture(),before=JSON.stringify(f.row);const result=await overtimeDecision(f.db,{...args,body});assert.equal(result.created,true);assert.equal(result.payable,false);assert.equal(result.decision.approvedMinutes,45);assert.equal(result.decision.candidateMinutes,60);assert.equal(result.decision.decidedById,"reviewer");assert.equal(result.decision.decidedAt,asOf);assert.equal(JSON.stringify(f.row),before);assert.deepEqual(f.calls[0],["transaction",{isolationLevel:"Serializable"}]);assert.deepEqual(f.calls.find(c=>c[0]==="actor")[1].where,{id:"reviewer",companyId:"tenant",status:"ACTIVE",authVersion:0});
});
test("rejection records zero and no financial side effect",async()=>{
  const f=fixture();const result=await overtimeDecision(f.db,{...args,body:{decision:"REJECTED",approvedMinutes:0,reason:"Not authorized"}});assert.equal(result.decision.approvedMinutes,0);assert.equal(result.decision.decision,"REJECTED");assert.equal(result.payable,false);
});
test("exact retry reuses original final decision; changed payload or reviewer cannot replace it",async()=>{
  const actor={id:"reviewer",employeeId:null};const f=fixture({actor});const first=await overtimeDecision(f.db,{...args,body});const second=await overtimeDecision(f.db,{...args,body,asOf:new Date(+asOf+60000)});assert.equal(second.created,false);assert.deepEqual(second.decision,first.decision);assert.equal(f.calls.filter(c=>c[0]==="create").length,1);await assert.rejects(overtimeDecision(f.db,{...args,body:{...body,approvedMinutes:40}}),{statusCode:409});actor.id="reviewer2";await assert.rejects(overtimeDecision(f.db,{...args,actorId:"reviewer2",body}),{statusCode:409});const read=await overtimeDecision(f.db,args);assert.equal(read.eligible,false);assert.equal(read.decision.approvedMinutes,45);
});
test("legacy, incomplete, corrupt and zero candidates cannot be approved",async()=>{
  for(const change of [{calculationState:null},{calculationState:"CHECKED_IN",checkOut:null},{overtimeCandidateMinutes:61},{checkOut:new Date("2026-11-30T12:00:00Z"),overtimeCandidateMinutes:0,workMinutes:480}]){const f=fixture({change});assert.equal((await overtimeDecision(f.db,args)).eligible,false);await assert.rejects(overtimeDecision(f.db,{...args,body}),{statusCode:409});assert.equal(f.saved(),null);}
});
test("above-candidate minutes and self or stale reviewer are rejected",async()=>{
  const f=fixture();await assert.rejects(overtimeDecision(f.db,{...args,body:{...body,approvedMinutes:61}}),{statusCode:400});for(const actor of [null,{id:"reviewer",employeeId:"emp"}]){const g=fixture({actor});await assert.rejects(overtimeDecision(g.db,{...args,body}),{statusCode:403});assert.equal(g.saved(),null);}
});
test("invalid identity, foreign attendance or inconsistent employee fails before write",async()=>{
  const f=fixture();await assert.rejects(overtimeDecision(f.db,{...args,companyId:null,body}),{statusCode:403});await assert.rejects(overtimeDecision(f.db,{...args,attendanceId:"bad/id",body}),{statusCode:400});assert.equal(f.calls.length,0);await assert.rejects(overtimeDecision(fixture({missing:true}).db,{...args,body}),{statusCode:404});await assert.rejects(overtimeDecision(fixture({missingEmployee:true}).db,{...args,body}),{statusCode:409});
});
test("unique and serializable conflicts are safe 409 responses",async()=>{
  for(const error of ["P2002","P2034"]){const f=fixture({error});await assert.rejects(overtimeDecision(f.db,{...args,body}),{statusCode:409});assert.equal(f.saved(),null);}
});
test("HTTP binds current user and server time, not query overrides; response is not cached",async()=>{
  const f=fixture();const p=require.resolve("../../src/config/prisma"),old=require.cache[p];require.cache[p]={id:p,filename:p,loaded:true,exports:f.db};const res=createResponse(),next=createNext(),start=Date.now();try{await createOvertimeDecision({user:{id:"reviewer",companyId:"tenant",authVersion:0},params:{id:"att"},query:{companyId:"foreign",actorId:"foreign"},body},res,next);}finally{if(old)require.cache[p]=old;else delete require.cache[p];}assert.equal(next.calls.length,0);assert.equal(res.statusCode,201);assert.equal(res.headers["cache-control"],"no-store");assert.ok(+res.body.data.decision.decidedAt>=start&&+res.body.data.decision.decidedAt<=Date.now());
});
test("schema, migration, routes, docs and backup preserve scoped final decisions",()=>{
  const read=p=>readFileSync(path.resolve(__dirname,"../..",p),"utf8");const schema=read("prisma/schema.prisma"),sql=read("prisma/migrations/20261202070000_add_attendance_overtime_decision/migration.sql"),routes=read("src/modules/hrm/hrm.routes.js"),backup=read("src/modules/backup/backup.controller.js");assert.match(schema,/model AttendanceOvertimeDecision/);assert.match(sql,/FOREIGN KEY \("companyId", "employeeId", "attendanceId"\)/);assert.match(sql,/ON DELETE RESTRICT ON UPDATE RESTRICT/);assert.match(sql,/"approvedMinutes" BETWEEN 1 AND "candidateMinutes"/);assert.match(sql,/ENABLE ROW LEVEL SECURITY/);assert.match(routes,/router\.post\("\/attendance\/:id\/overtime-decision", auth, permission\("hrm.attendance.view"\), permission\("hrm.payroll.view"\), permission\("hrm.attendance.manage"\), permission\("hrm.payroll.manage"\)/);assert.match(backup,/prisma\.attendanceOvertimeDecision\.findMany\(\{ where: \{ companyId \}/);assert.match(backup,/attendanceOvertimeDecisions: Array\.isArray/);assert.ok(require("../../src/docs/api.docs").paths["/hrm/attendance/{id}/overtime-decision"].post.responses["409"]);
});
