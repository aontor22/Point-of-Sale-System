"use strict";
const test=require("node:test"), assert=require("node:assert/strict");
const {fixture,session,origin,workDate}=require("../helpers/attendancePunchFixture");
const {digestAttendanceChallenge}=require("../../src/modules/hrm/attendance-passkey-foundation.service");
const denied=(fn,status)=>assert.rejects(fn,e=>e.statusCode===status);
test("punch disabled by default and requires trusted origin and linked active employee",async()=>{
  await denied(()=>fixture({envOverride:{}}).options(),404);const f=fixture();await denied(()=>f.options({origin:"https://foreign.test"}),403);await denied(()=>f.options({session:{...session,employeeId:null}}),403);f.account.employee.status="INACTIVE";await denied(()=>f.options(),403);assert.equal(f.challenges.length,0);
});
test("punch options validate window, purpose, date and registered credentials",async()=>{
  const f=fixture();for(const change of [{purpose:"REGISTER"},{workDate:"2026-02-30"},{workDate:"2026-12-01"}]) await denied(()=>f.options(change),400);await denied(()=>f.options({purpose:"CHECK_OUT"}),409);f.keys[0].revokedAt=f.now;await denied(()=>f.options(),409);assert.equal(f.challenges.length,0);
});
test("punch challenge binds identity, purpose and work date and requires UV",async()=>{
  const f=fixture(),o=await f.options({employeeId:"foreign"});const r=f.challenges[0];assert.equal(r.employeeId,session.employeeId);assert.equal(r.purpose,"CHECK_IN");assert.equal(r.workDate.toISOString().slice(0,10),workDate);assert.equal(r.challengeDigest,digestAttendanceChallenge(o.options.challenge));assert.equal(o.options.userVerification,"required");assert.equal(r.expiresAt-r.createdAt,300000);assert.equal(o.options.allowCredentials[0].id,f.keys[0].credentialId);
});
test("verified check-in uses server time, records proof and consumes challenge atomically",async()=>{
  const f=fixture(),o=await f.options(),r=await f.verify(o,{checkIn:"1900-01-01",purpose:"CHECK_OUT",employeeId:"foreign",status:"ABSENT"});assert.equal(r.purpose,"CHECK_IN");assert.equal(r.status,"LATE");assert.equal(r.lateMinutes,31);assert.equal(+r.checkIn,+f.now);assert.equal(r.workMinutes,null);assert.equal(f.rows[0].employeeId,session.employeeId);assert.equal(f.rows[0].shiftSnapshot.checkInVerification.method,"WEBAUTHN");assert.equal(f.rows[0].shiftSnapshot.checkInVerification.passkeyId,"passkey-a");assert.equal(f.keys[0].signCount,1n);assert.equal(+f.challenges[0].consumedAt,+f.now);assert.equal(r.shiftSnapshot,undefined);assert.equal(r.employee,undefined);
});
test("checkout uses original snapshot after shift and timezone change",async()=>{
  const f=fixture();await f.verify(await f.options());const original=structuredClone(f.rows[0].shiftSnapshot);f.employee.shift=null;f.setTimezone("UTC");f.setTime(`${workDate}T12:00:00Z`);const o=await f.options({purpose:"CHECK_OUT"}),r=await f.verify(o);assert.equal(r.workMinutes,449);assert.equal(r.calculationState,"COMPLETED");assert.equal(r.lateMinutes,31);const {checkOutVerification,...saved}=f.rows[0].shiftSnapshot;assert.deepEqual(saved,original);assert.equal(checkOutVerification.method,"WEBAUTHN");assert.equal(f.keys[0].signCount,2n);await denied(()=>f.options({purpose:"CHECK_OUT"}),409);
});
test("foreign credential, stale session, expired and wrong-purpose challenge cannot punch",async()=>{
  const f=fixture(),o=await f.options();await denied(()=>f.verify(o,{session:{...session,authVersion:1}}),403);const foreignResponse=f.response(o);delete foreignResponse.response.userHandle;await denied(()=>f.verify(o,{session:{...session,companyId:"foreign"},response:foreignResponse}),403);const response=f.response(o);response.id=response.rawId=Buffer.from("foreign").toString("base64url");await denied(()=>f.verify(o,{response}),403);f.challenges[0].purpose="REGISTER";await denied(()=>f.verify(o),409);f.challenges[0].purpose="CHECK_IN";f.setTime(`${workDate}T03:36:00Z`);await denied(()=>f.verify(o),409);assert.equal(f.rows.length,0);
});
test("malformed response, wrong handle, invalid signature or cross-origin assertion never writes",async()=>{
  const f=fixture(),o=await f.options();for(const change of [{challenge:"bad"},{crossOrigin:true},{topOrigin:origin},{valid:false},{origin:"https://foreign.test"}]) await denied(()=>f.verify(o,{response:f.response(o,change)}),400);const r=f.response(o);r.response.userHandle="wrong";await denied(()=>f.verify(o,{response:r}),400);await denied(()=>f.verify(o,{response:{}}),400);assert.equal(f.rows.length,0);assert.equal(f.challenges[0].consumedAt,null);assert.equal(f.keys[0].signCount,0n);
});
test("revoked credential cannot be used and stale counter rejected",async()=>{
  const f=fixture(),o=await f.options();f.keys[0].revokedAt=f.now;await denied(()=>f.verify(o),403);f.keys[0].revokedAt=null;f.keys[0].signCount=3n;await denied(()=>f.verify(o,{response:f.response(o,{counter:3})}),400);assert.equal(f.rows.length,0);
});
test("sequential and concurrent replays create exactly one attendance",async()=>{
  const f=fixture(),o=await f.options();const results=await Promise.allSettled([f.verify(o),f.verify(o)]);assert.equal(results.filter(r=>r.status==="fulfilled").length,1);assert.equal(results.find(r=>r.status==="rejected").reason.statusCode,409);await denied(()=>f.verify(o),409);assert.equal(f.rows.length,1);
});
test("failed attendance insert rolls back challenge and signature counter",async()=>{
  const f=fixture(),o=await f.options();f.setFailure(true);await denied(()=>f.verify(o),409);assert.equal(f.challenges[0].consumedAt,null);assert.equal(f.keys[0].signCount,0n);assert.equal(f.rows.length,0);f.setFailure(false);await f.verify(o);assert.equal(f.rows.length,1);
});
test("server revalidates punch time at verification and rejects after shift window",async()=>{
  const f=fixture();f.setTime(`${workDate}T04:59:00Z`);const o=await f.options();f.setTime(`${workDate}T05:00:01Z`);await denied(()=>f.verify(o),400);assert.equal(f.challenges[0].consumedAt,null);assert.equal(f.keys[0].signCount,0n);assert.equal(f.rows.length,0);
});
test("night shift checkout uses previous work date and server clock",async()=>{
  const f=fixture({shiftOverride:{startTime:"22:00",endTime:"06:00"}});f.setTime(`${workDate}T16:00:00Z`);await f.verify(await f.options());f.setTime("2026-12-03T00:00:00Z");const r=await f.verify(await f.options({purpose:"CHECK_OUT"}));assert.equal(r.workDate,workDate);assert.equal(r.workMinutes,420);assert.equal(r.status,"PRESENT");
});
test("challenge issuance is bounded and expired records are cleaned",async()=>{
  const f=fixture();for(let i=0;i<5;i++)await f.options();await denied(()=>f.options(),429);f.setTime(`${workDate}T03:36:00Z`);await f.options();assert.equal(f.challenges.length,1);
});
test("two separate challenges cannot produce duplicate punches, including zero counters",async()=>{
  const f=fixture(),a=await f.options(),b=await f.options();await f.verify(a,{response:f.response(a,{counter:0})});await denied(()=>f.verify(b,{response:f.response(b,{counter:0})}),409);assert.equal(f.rows.length,1);assert.equal(f.keys[0].signCount,0n);assert.equal(f.challenges.find(x=>x.id===b.challengeId).consumedAt,null);
});
test("failed checkout rolls back counter and challenge while preserving the original check-in",async()=>{
  const f=fixture();await f.verify(await f.options());f.setTime(`${workDate}T12:00:00Z`);const o=await f.options({purpose:"CHECK_OUT"});const before=structuredClone(f.rows[0]);f.setFailure(true);await denied(()=>f.verify(o),409);assert.deepEqual(f.rows[0],before);assert.equal(f.keys[0].signCount,1n);assert.equal(f.challenges.find(x=>x.id===o.challengeId).consumedAt,null);f.setFailure(false);assert.equal((await f.verify(o)).calculationState,"COMPLETED");
});
test("check-in refuses an overlapping open previous shift",async()=>{
  const f=fixture();f.rows.push({id:"prior",companyId:session.companyId,employeeId:session.employeeId,date:new Date("2026-12-01T00:00:00Z"),checkIn:new Date("2026-12-01T16:00:00Z"),checkOut:null,calculationState:"CHECKED_IN",shiftSnapshot:{window:{checkOutClosesMs:+new Date("2026-12-02T04:00:00Z")}}});await denied(()=>f.options(),409);assert.equal(f.challenges.length,0);
});
