"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const { payrollAttendancePreview, monthBounds, getPayrollAttendancePreview } = require("../../src/modules/hrm/payroll-attendance-preview.service");
const { calculateAttendance } = require("../../src/modules/hrm/attendance-calculation.service");
const { createResponse, createNext } = require("../helpers/httpMocks");
const shift = { startTime: "09:00", endTime: "18:00", breakMinutes: 60, lateGraceMinutes: 30,
  earlyCheckInMinutes: 30, maxLateCheckInMinutes: 120, earlyExitGraceMinutes: 0, maxLateCheckOutMinutes: 120 };
const asOf = new Date("2026-12-03T00:00:00Z");
const args = { companyId: "tenant", payrollId: "payroll", asOf };
const date = new Date("2026-11-30T00:00:00Z");
function completed({ workDate = "2026-11-30", policy = shift, checkIn = "2026-11-30T03:00:00Z", checkOut = "2026-11-30T13:00:00Z" } = {}) {
  const entry = new Date(checkIn), exit = new Date(checkOut);
  const result = calculateAttendance({ workDate, shift: policy, timeZone: "Asia/Dhaka", checkIn: entry, checkOut: exit, asOf });
  return { id: "attendance", date: new Date(workDate + "T00:00:00Z"), checkIn: entry, checkOut: exit,
    status: result.status, calculationState: result.state, workMinutes: result.workMinutes, lateMinutes: result.lateMinutes,
    earlyExitMinutes: result.earlyExitMinutes, overtimeCandidateMinutes: result.overtimeCandidateMinutes,
    shiftSnapshot: { version: 1, workDate, timeZone: "Asia/Dhaka", shift: policy, window: result.window,
      checkInVerification: { method: "WEBAUTHN", verifiedAt: entry.toISOString(), passkeyId: "private-key-id" },
      checkOutVerification: { method: "WEBAUTHN", verifiedAt: exit.toISOString(), passkeyId: "private-key-id" } } };
}
function fixture({ rows = [completed()], payroll = {}, missingPayroll = false, missingEmployee = false } = {}) {
  const calls = [];
  const tx = {
    payroll: { findFirst: async q => { calls.push(["payroll",q]); return missingPayroll ? null : { id: "payroll", employeeId: "emp", payrollMonth: "2026-11", paymentStatus: "PENDING", accountingStatus: "UNPOSTED", ...payroll }; } },
    employee: { findFirst: async q => { calls.push(["employee",q]); return missingEmployee ? null : { id: "emp" }; } },
    attendance: { findMany: async q => { calls.push(["attendance",q]); return rows; } },
  };
  return { calls, db: { $transaction: async (fn, options) => { calls.push(["transaction",options]); return fn(tx); } } };
}
test("canonical payroll month uses UTC exclusive boundary including leap year and year rollover", () => {
  assert.deepEqual(monthBounds("2024-02"), { start: new Date("2024-02-01Z"), end: new Date("2024-03-01Z") });
  assert.equal(monthBounds("2026-12").end.toISOString(), "2027-01-01T00:00:00.000Z");
  for (const bad of ["2026-1", "2026-00", "2026-13", "2026-11-01", "9999-12", null]) assert.throws(() => monthBounds(bad), { statusCode: 409 });
});
test("payroll and employee are tenant scoped; date filter and bounded consistent reads are exact", async () => {
  const { db,calls } = fixture(); const result = await payrollAttendancePreview(db,args);
  assert.deepEqual(calls[0], ["transaction",{ isolationLevel: "RepeatableRead" }]);
  assert.deepEqual(calls[1][1].where, { id: "payroll", companyId: "tenant" });
  assert.deepEqual(calls[2][1].where, { id: "emp", companyId: "tenant" });
  assert.deepEqual(calls[3][1].where, { companyId: "tenant", employeeId: "emp", date: { gte: new Date("2026-11-01Z"), lt: new Date("2026-12-01Z") } });
  assert.equal(calls[3][1].take,129); assert.equal(result.scope,"RECORDED_PAYROLL_MONTH");
  assert.equal(result.payrollLocked,false); assert.equal(result.reviewRequired,false);
  assert.equal(result.summary.netWorkMinutes,540); assert.equal(result.summary.overtimeCandidateMinutes,60);
  assert.equal(result.records[0].source,"PASSKEY"); assert.ok(!JSON.stringify(result).includes("private-key-id"));
  assert.equal(result.records[0].state,"COMPLETED"); assert.equal(result.asOf,asOf.toISOString());
  assert.equal("approvedOvertimeMinutes" in result.summary,false); assert.equal("netSalary" in result.payroll,false);
});
test("overnight checkout in next month belongs to original canonical work date", async () => {
  const row = completed({ policy: {...shift,startTime:"22:00",endTime:"06:00",breakMinutes:0}, checkIn:"2026-11-30T16:00:00Z",checkOut:"2026-12-01T01:00:00Z" });
  const result=await payrollAttendancePreview(fixture({rows:[row]}).db,args);
  assert.equal(result.records[0].workDate,"2026-11-30"); assert.equal(result.summary.overtimeCandidateMinutes,60);
});
test("legacy, open and missing checkout cannot create candidate or fabricate known work", async () => {
  const row=completed(); const open={...row, id:"open",calculationState:"CHECKED_IN",checkOut:null};
  const rows=[{...row,id:"legacy",calculationState:null},open];
  const result=await payrollAttendancePreview(fixture({rows}).db,args);
  assert.equal(result.summary.legacy,1); assert.equal(result.summary.missingCheckout,1); assert.equal(result.summary.knownNetWorkRecords,0); assert.equal(result.summary.overtimeCandidateMinutes,0); assert.equal(result.reviewRequired,true);
  assert.ok(result.records.every(r=>r.netWorkMinutes===null&&r.overtimeCandidateMinutes===null));
  const live=await payrollAttendancePreview(fixture({rows:[open]}).db,{...args,asOf:new Date("2026-11-30T04:00:00Z")});assert.equal(live.summary.checkedIn,1);
});
test("contradictory stored candidate, window, timezone or status requires review without rewriting history", async () => {
  const row=completed(); const bad=[{...row,overtimeCandidateMinutes:61},{...row,workMinutes:0},{...row,status:"ABSENT"},{...row,shiftSnapshot:{...row.shiftSnapshot,timeZone:"Invalid/Zone"}},{...row,shiftSnapshot:{...row.shiftSnapshot,window:{...row.shiftSnapshot.window,scheduledWorkMinutes:1}}}];
  const before=JSON.stringify(bad); const result=await payrollAttendancePreview(fixture({rows:bad}).db,args);
  assert.equal(result.summary.reviewRequired,5); assert.equal(result.summary.overtimeCandidateMinutes,0); assert.equal(result.summary.knownNetWorkRecords,0); assert.equal(JSON.stringify(bad),before);
});
test("known zero work minutes stays known and no absence is inferred from empty month", async () => {
  const row=completed({checkOut:"2026-11-30T03:01:00Z"});
  const result=await payrollAttendancePreview(fixture({rows:[row]}).db,args);
  assert.equal(result.summary.knownNetWorkRecords,1); assert.equal(result.records[0].netWorkMinutes,0);
  const empty=await payrollAttendancePreview(fixture({rows:[]}).db,args);assert.equal(empty.summary.records,0);assert.equal(empty.summary.knownNetWorkRecords,0);assert.equal("absent" in empty.summary,false);
});
test("posted, paid or processing payroll is flagged locked and remains read-only", async () => {
  for(const payroll of [{accountingStatus:"ACCRUED"},{accountingStatus:"PAID"},{paymentStatus:"PAID"},{paymentStatus:"PROCESSING"}]) {
    const result=await payrollAttendancePreview(fixture({payroll}).db,args);assert.equal(result.payrollLocked,true);assert.equal(result.summary.overtimeCandidateMinutes,60);
  }
});
test("invalid identity, unknown payroll, inconsistent tenant or oversized month fails closed", async () => {
  const f=fixture();await assert.rejects(payrollAttendancePreview(f.db,{...args,companyId:null}),{statusCode:403});await assert.rejects(payrollAttendancePreview(f.db,{...args,payrollId:"bad/id"}),{statusCode:400});assert.equal(f.calls.length,0);
  await assert.rejects(payrollAttendancePreview(fixture({missingPayroll:true}).db,args),{statusCode:404});await assert.rejects(payrollAttendancePreview(fixture({missingEmployee:true}).db,args),{statusCode:409});
  await assert.rejects(payrollAttendancePreview(fixture({payroll:{payrollMonth:"November 2026"}}).db,args),{statusCode:409});await assert.rejects(payrollAttendancePreview(fixture({rows:Array(129).fill(completed())}).db,args),{statusCode:409});
});
test("HTTP uses only authenticated company, stored payroll and server time; response is not cached", async () => {
  const f=fixture(); const p=require.resolve("../../src/config/prisma");const original=require.cache[p];require.cache[p]={id:p,filename:p,loaded:true,exports:f.db};
  const res=createResponse(),next=createNext();const before=Date.now();
  try { await getPayrollAttendancePreview({ user:{companyId:"tenant"},params:{id:"payroll"},query:{companyId:"foreign",employeeId:"foreign",payrollMonth:"2099-12",asOf:"2099-01-01"}},res,next); }
  finally { if(original)require.cache[p]=original;else delete require.cache[p]; }
  assert.equal(next.calls.length,0);assert.equal(res.statusCode,200);assert.equal(res.headers["cache-control"],"no-store");assert.ok(+new Date(res.body.data.asOf)>=before&&+new Date(res.body.data.asOf)<=Date.now());assert.equal(res.body.data.payroll.payrollMonth,"2026-11");assert.equal(f.calls[1][1].where.companyId,"tenant");
});
test("route requires both payroll and attendance read permissions and documents nonpayable candidates", () => {
  const routes=readFileSync(path.resolve(__dirname,"../../src/modules/hrm/hrm.routes.js"),"utf8");
  assert.ok(routes.includes('router.get("/payroll/:id/attendance-preview", auth, permission("hrm.payroll.view"), permission("hrm.attendance.view"), getPayrollAttendancePreview)'));
  const operation=require("../../src/docs/api.docs").paths["/hrm/payroll/{id}/attendance-preview"].get;
  assert.match(operation.description,/overtime approval, payable amounts and deductions are not calculated/);assert.ok(operation.responses["409"]);
});
