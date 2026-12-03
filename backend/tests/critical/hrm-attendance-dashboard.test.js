"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { attendanceDashboard, dashboardPageSummary, dashboardDateWhere, dashboardStaffSummary } = require("../../src/modules/hrm/attendance-dashboard.service");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");
const { createResponse, createNext } = require("../helpers/httpMocks");
const date = new Date("2026-12-02T00:00:00Z");
const checkIn = new Date("2026-12-02T03:31:00Z");
const checkOut = new Date("2026-12-02T12:00:00Z");
const deadline = +new Date("2026-12-02T14:00:00Z");
const snapshot = {version:1, workDate:"2026-12-02", shiftName:"Morning", timeZone:"Asia/Dhaka", window:{checkOutClosesMs:deadline}, checkInVerification:{method:"WEBAUTHN", verifiedAt:checkIn.toISOString(), passkeyId:"private"}};
const row = {id:"a", companyId:"tenant", employeeId:"emp", date, checkIn, checkOut:null, calculationState:"CHECKED_IN", shiftSnapshot:snapshot, status:"LATE", lateMinutes:31, earlyExitMinutes:null, overtimeCandidateMinutes:null, workMinutes:null};
const complete = {...row, checkOut, calculationState:"COMPLETED", earlyExitMinutes:0, overtimeCandidateMinutes:0, workMinutes:449};
const now = new Date(deadline+1);
test("manual history never receives invented calculation or verification fields",()=>{
 const d=attendanceDashboard({...row,calculationState:null,workMinutes:480},now);
 assert.equal(d.source,"MANUAL");assert.equal(d.state,"LEGACY");assert.equal(d.protected,false);assert.equal(d.netWorkMinutes,null);assert.equal(d.checkInVerified,false);
});
test("missing checkout is a read-only state after the exact historical deadline",()=>{
 const before=structuredClone(row);
 assert.equal(attendanceDashboard(row,new Date(deadline)).state,"CHECKED_IN");
 const d=attendanceDashboard(row,now);assert.equal(d.state,"MISSING_CHECK_OUT");assert.equal(d.netWorkMinutes,null);assert.equal(d.lateMinutes,31);assert.equal(d.checkoutDeadline,new Date(deadline).toISOString());assert.deepEqual(row,before);
});
test("mixed, fully verified and admin shift sources are distinguished without exposing credential metadata",()=>{
 assert.equal(attendanceDashboard(complete,now).source,"MIXED");
 const d=attendanceDashboard({...complete,shiftSnapshot:{...snapshot,checkOutVerification:{method:"WEBAUTHN",verifiedAt:checkOut.toISOString(),passkeyId:"secret"}}},now);
 assert.equal(d.source,"PASSKEY");assert.equal(d.checkOutVerified,true);assert.equal(d.netWorkMinutes,449);assert.equal(d.earlyExitMinutes,0);assert.ok(!JSON.stringify(d).includes("secret"));assert.ok(!JSON.stringify(d).includes("private"));
 assert.equal(attendanceDashboard({...complete,shiftSnapshot:{...snapshot,checkInVerification:null}},now).source,"ADMIN_SHIFT");
});
test("invalid snapshot or contradictory state is flagged for review without fabricated metrics",()=>{
 for(const bad of [{...row,shiftSnapshot:null},{...row,shiftSnapshot:{...snapshot,workDate:"2026-12-03"}},{...row,calculationState:"COMPLETED"},{...complete,checkOut:new Date(deadline+2)}]){
  const d=attendanceDashboard(bad,now);assert.equal(d.state,"REVIEW_REQUIRED");assert.equal(d.netWorkMinutes,null);assert.equal(d.protected,true);
 }
});
test("zero minutes are known; page summary is explicitly page scoped and excludes unknown work time",()=>{
 const rows=[row, {...complete,workMinutes:0,earlyExitMinutes:2,overtimeCandidateMinutes:3},{...row,calculationState:null}].map(r=>({dashboard:attendanceDashboard(r,now)}));
 const d=dashboardPageSummary(rows);assert.equal(d.scope,"CURRENT_PAGE");assert.equal(d.records,3);assert.equal(d.missingCheckout,1);assert.equal(d.completed,1);assert.equal(d.late,2);assert.equal(d.earlyExit,1);assert.equal(d.overtimeCandidates,1);assert.equal(d.netWorkMinutes,0);assert.equal(d.knownNetWorkRecords,1);assert.equal(d.mixed,1);assert.equal(d.manual,1);
});
test("calendar date filters retain legacy branch and use UTC calculated date boundaries",()=>{
 const legacy={date:{gte:date,lte:new Date(+date+123)}};
 const filter=dashboardDateWhere("2026-12-02","2026-12-02",legacy);
 assert.deepEqual(filter.OR[0],{calculationState:null,...legacy});assert.deepEqual(filter.OR[1],{calculationState:{not:null},date:{gte:date,lt:new Date("2026-12-03T00:00:00Z")}});
 assert.equal(dashboardDateWhere("2026-12-02T03:00:00Z",null,legacy),legacy);
});
test("admin list preserves scoped pagination and returns recorded staff coverage without writes",async()=>{
 const calls=[];const db={attendance:{findMany:async args=>{calls.push(args);return [row];},count:async args=>{calls.push(args);return 1;}},employee:{count:async args=>{calls.push(args);return !args.where.attendance ? 2 : args.where.attendance.some?.status?.in ? 1 : args.where.attendance.some?.status === "LATE" || args.where.attendance.none ? 1 : 0;}}};
 const imagePath=require.resolve("../../src/utils/cloudinaryEntityImage");const prior=require.cache[imagePath];require.cache[imagePath]={id:imagePath,filename:imagePath,loaded:true,exports:{}};
 let controller;try{controller=loadWithPrismaMock("src/modules/hrm/hrm.controller.js",db);}finally{if(prior)require.cache[imagePath]=prior;else delete require.cache[imagePath];}
 const res=createResponse(),next=createNext();const before=Date.now();await controller.getAttendance({user:{companyId:"tenant"},query:{page:"2",limit:"10",employeeId:"emp",status:"LATE",startDate:"2026-12-02",endDate:"2026-12-02",asOf:"2035-01-01"}},res,next);
 assert.equal(next.calls.length,0);assert.equal(res.statusCode,200);const d=res.body.data;assert.ok(+new Date(d.asOf)>=before&&+new Date(d.asOf)<=Date.now());assert.equal(d.attendance[0].calculationState,"CHECKED_IN");assert.equal(d.dashboardPage.records,1);assert.deepEqual(d.items,d.attendance);assert.equal(d.summary.present,1);assert.equal(d.summary.attendanceRate,0.5);assert.equal(d.summary.unrecorded,1);assert.equal(d.summary.late,1);assert.equal(d.summary.attendanceRateBasis,"MATCHED_STAFF_RECORDED_ATTENDANCE");assert.equal(calls[0].skip,10);assert.equal(calls[0].take,10);assert.equal(calls[0].where.status,"LATE");assert.ok(calls.every(x=>x.where.companyId==="tenant"));
});

// A small in-memory query double checks the actual relation predicates and
// demonstrates why employee counts cannot be replaced with row counts.
test("late and half-day employees count once even after checkout and across multiple records", async () => {
 const staff=[
  {id:"a",companyId:"tenant",records:[{companyId:"tenant",status:"LATE",date,checkOut},{companyId:"tenant",status:"PRESENT",date}]},
  {id:"b",companyId:"tenant",records:[{companyId:"tenant",status:"HALF_DAY",date}]},
  {id:"c",companyId:"tenant",records:[{companyId:"tenant",status:"ABSENT",date}]},
  {id:"d",companyId:"tenant",records:[{companyId:"tenant",status:"ON_LEAVE",date}]},
  {id:"e",companyId:"tenant",records:[]},
  {id:"f",companyId:"other",records:[{companyId:"other",status:"PRESENT",date}]},
  {id:"g",companyId:"tenant",records:[{companyId:"other",status:"PRESENT",date},{companyId:"tenant",status:"PRESENT",date:new Date(+date+86400000)}]},
 ];
 const db={employee:{count:async ({where})=>staff.filter(e=>{
  if(e.companyId!==where.companyId || (where.id && e.id!==where.id)) return false;
  const rel=where.attendance;if(!rel)return true;
  const match=rel.some||rel.none;
  const any=e.records.some(r=>r.companyId===match.companyId && +r.date===+match.date && (!match.status || (match.status.in ? match.status.in.includes(r.status) : match.status===r.status)));
  return rel.some ? any : !any;
 }).length}};
 const s=await dashboardStaffSummary(db,{companyId:"tenant"},{date});
 assert.deepEqual(s,{totalEmployees:6,present:2,absent:1,late:1,onLeave:1,unrecorded:2,attendanceRate:2/6,attendanceRateBasis:"MATCHED_STAFF_RECORDED_ATTENDANCE"});
 const one=await dashboardStaffSummary(db,{companyId:"tenant",id:"a"},{date});
 assert.equal(one.present,1);assert.equal(one.attendanceRate,1);assert.equal(one.late,1);
 const empty=await dashboardStaffSummary(db,{companyId:"tenant",id:"missing"},{date});
 assert.equal(empty.totalEmployees,0);assert.equal(empty.attendanceRate,0);
});
