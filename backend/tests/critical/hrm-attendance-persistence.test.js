"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");
const { createResponse, createNext } = require("../helpers/httpMocks");

const shift = { id: "shift-a", companyId: "a", name: "Morning", status: true, startTime: "09:00", endTime: "18:00", breakMinutes: 60,
  lateGraceMinutes: 30, earlyCheckInMinutes: 30, maxLateCheckInMinutes: 120, earlyExitGraceMinutes: 0, maxLateCheckOutMinutes: 120 };
const workDate = "2026-01-15";
const payload = { calculationMode: "SHIFT", employeeId: "emp", date: workDate, checkIn: `${workDate}T03:31:00Z` };
const legacy = { id: "legacy", companyId: "a", employeeId: "emp", date: new Date(`${workDate}T00:00:00Z`), checkIn: null, checkOut: null, status: "PRESENT", workMinutes: null };

function load({ rows = [], employeeShift = shift, employeeStatus = "ACTIVE", timezone = "Asia/Dhaka", errorCode, grants = ["hrm.attendance.view", "hrm.attendance.create", "hrm.attendance.update", "hrm.attendance.delete"] } = {}) {
  const calls = [];
  const records = structuredClone(rows);
  const match = (r, w) => {
    if (w.id !== undefined && r.id !== w.id) return false;
    if (w.companyId !== undefined && r.companyId !== w.companyId) return false;
    if (w.employeeId !== undefined && r.employeeId !== w.employeeId) return false;
    if (w.calculationState?.not === null && r.calculationState == null) return false;
    if (w.date instanceof Date && +w.date !== +r.date) return false;
    if (w.date?.in && !w.date.in.some(d => +d === +r.date)) return false;
    if (w.date?.gte && +r.date < +w.date.gte) return false;
    if (w.date?.lte && +r.date > +w.date.lte) return false;
    return true;
  };
  const db = {
    employee: { findFirst: async args => { calls.push(["employee", args]); return args.where.companyId === "a" && args.where.id === "emp" ? { id: "emp", status: employeeStatus, shift: employeeShift } : null; } },
    appSetting: { findMany: async args => { calls.push(["settings", args]); return [{ key: "timezone", value: JSON.stringify(timezone) }]; } },
    attendance: {
      findFirst: async args => { calls.push(["find", args]); return records.find(r => match(r, args.where)) || null; },
      create: async args => { calls.push(["create", args]); const row = { id: "new", ...args.data }; records.push(row); return row; },
      update: async args => { calls.push(["update", args]); const r = records.find(r => match(r, args.where)); Object.assign(r, args.data); return r; },
      upsert: async args => { calls.push(["upsert", args]); return args.create; },
      delete: async args => { calls.push(["delete", args]); return {}; },
    },
  };
  const prisma = { $transaction: async (fn, options) => { calls.push(["transaction", options]); if (errorCode) throw Object.assign(new Error("DB conflict"), {code: errorCode}); return fn(db); } };
  const imagePath = require.resolve("../../src/utils/cloudinaryEntityImage");
  const prior = require.cache[imagePath];
  require.cache[imagePath] = { id: imagePath, filename: imagePath, loaded: true, exports: {} };
  let controller;
  try { controller = loadWithPrismaMock("src/modules/hrm/hrm.controller.js", prisma); }
  finally { if (prior) require.cache[imagePath] = prior; else delete require.cache[imagePath]; }
  async function invoke(action, body = {}, id = "new") {
    const res = createResponse(), next = createNext();
    await controller[action]({ user: { companyId: "a", role: {companyId: "a", status: true, permissions: grants.map(key => ({permission:{key}}))} }, params: { id }, body }, res, next);
    return { status: next.calls[0]?.statusCode || res.statusCode, data: res.body?.data?.attendance, error: next.calls[0] };
  }
  return { invoke, records, calls };
}
const writes = calls => calls.filter(c => ["create", "update", "upsert", "delete"].includes(c[0]));

async function saved() {
  const ctx = load();
  const r = await ctx.invoke("createAttendance", payload);
  assert.equal(r.status, 201);
  return structuredClone(r.data);
}

test("calculated create uses server shift and company timezone and ignores client totals", async () => {
  const { invoke, calls } = load();
  const r = await invoke("createAttendance", { ...payload, status: "ABSENT", workMinutes: 999, shiftSnapshot: { malicious: true }, asOf: "2035-01-01T00:00:00Z" });
  assert.equal(r.status, 201); assert.equal(r.data.status, "LATE"); assert.equal(r.data.lateMinutes, 31);
  assert.equal(r.data.workMinutes, null); assert.equal(r.data.shiftSnapshot.shiftId, "shift-a");
  assert.equal(r.data.shiftSnapshot.timeZone, "Asia/Dhaka"); assert.equal(r.data.date.toISOString(), `${workDate}T00:00:00.000Z`);
  assert.equal(calls[0][1].isolationLevel, "Serializable");
  assert.equal(calls.find(c => c[0] === "settings")[1].where.companyId, "a");
});

test("checkout uses historical snapshot after shift and timezone change", async () => {
  const row = await saved();
  const { invoke, calls } = load({ rows: [row], employeeShift: null, timezone: "UTC" });
  const r = await invoke("updateAttendance", { calculationMode: "SHIFT", checkOut: `${workDate}T12:00:00Z`, workMinutes: 900, status: "ABSENT" });
  assert.equal(r.status, 200); assert.equal(r.data.calculationState, "COMPLETED"); assert.equal(r.data.workMinutes, 449);
  assert.equal(r.data.lateMinutes, 31); assert.deepEqual(r.data.shiftSnapshot, row.shiftSnapshot);
  assert.ok(!calls.some(c => ["employee", "settings"].includes(c[0]))); assert.equal(calls.find(c => c[0] === "update")[1].where.companyId, "a");
  assert.ok(!Object.hasOwn(calls.find(c => c[0] === "update")[1].data, "shiftSnapshot"));
});

test("company timezone is read rather than accepted from the client", async () => {
  const { invoke } = load({timezone: "UTC"});
  const r = await invoke("createAttendance", { ...payload, checkIn: `${workDate}T09:30:00Z`, timeZone: "Asia/Dhaka" });
  assert.equal(r.status, 201); assert.equal(r.data.status, "PRESENT"); assert.equal(r.data.shiftSnapshot.timeZone, "UTC");
});

test("foreign employees and inactive or unassigned shifts cannot create attendance", async () => {
  for (const [options, body, expected] of [[{}, { employeeId: "foreign" }, 404], [{employeeShift: null}, {}, 400], [{employeeStatus: "INACTIVE"}, {}, 400], [{employeeShift:{...shift,status:false}}, {}, 400], [{employeeShift:{...shift,companyId:"b"}}, {}, 400]]) {
    const {invoke,calls}=load(options); assert.equal((await invoke("createAttendance", {...payload,...body})).status,expected); assert.equal(writes(calls).length,0);
  }
});

test("invalid work date, missing check-in, out-of-window and future punches never write", async () => {
  for (const body of [{date:"2026-02-30"},{checkIn:null},{checkIn:`${workDate}T03:00:00`},{checkIn:`${workDate}T00:00:00Z`},{date:"2099-01-01",checkIn:"2099-01-01T03:00:00Z"},{calculationMode:"OTHER"}]) {
    const {invoke,calls}=load(); assert.equal((await invoke("createAttendance",{...payload,...body})).status,400); assert.equal(writes(calls).length,0);
  }
});

test("calculated create cannot overwrite legacy or calculated records or ambiguous old dates", async () => {
  for (const row of [legacy, await saved(), {...legacy,date:new Date(`${workDate}T06:00:00Z`)}]) {
    const {invoke,calls}=load({rows:[row]}); assert.equal((await invoke("createAttendance",payload)).status,409); assert.equal(writes(calls).length,0);
  }
});

test("manual create, update and delete cannot overwrite calculated history", async () => {
  const row = await saved();
  for (const [action, body] of [["createAttendance",{employeeId:"emp",date:workDate}],["updateAttendance",{workMinutes:1}],["deleteAttendance",{}]]) {
    const {invoke,calls}=load({rows:[row]}); assert.equal((await invoke(action,body)).status,409); assert.equal(writes(calls).length,0);
  }
});

test("calculated check-in, employee, date and completed checkout are protected", async () => {
  const row = await saved();
  for (const body of [{checkIn:`${workDate}T03:32:00Z`},{employeeId:"foreign"},{date:"2026-01-16"}]) {
    const {invoke,calls}=load({rows:[row]}); assert.equal((await invoke("updateAttendance",{calculationMode:"SHIFT",...body})).status,409); assert.equal(writes(calls).length,0);
  }
  const ctx=load({rows:[row]}); assert.equal((await ctx.invoke("updateAttendance",{calculationMode:"SHIFT",checkOut:`${workDate}T12:00:00Z`})).status,200);
  assert.equal((await ctx.invoke("updateAttendance",{calculationMode:"SHIFT",checkOut:null})).status,409);
});

test("legacy manual workflows retain manual values and cannot silently convert old history", async () => {
  const {invoke,calls}=load({rows:[legacy]});
  const r=await invoke("createAttendance",{employeeId:"emp",date:workDate,status:"HALF_DAY",workMinutes:123});
  assert.equal(r.status,201); assert.equal(r.data.status,"HALF_DAY"); assert.equal(r.data.workMinutes,123);
  assert.equal((await invoke("updateAttendance",{workMinutes:321},"legacy")).data.workMinutes,321);
  assert.equal((await invoke("updateAttendance",{calculationMode:"SHIFT"},"legacy")).status,409);
  assert.equal((await invoke("deleteAttendance",{},"legacy")).status,200);
  assert.equal(writes(calls).length,3);
});

test("manual foreign employee writes and foreign attendance operations are blocked", async () => {
  const {invoke,calls}=load({rows:[legacy,{...legacy,id:"foreign",companyId:"b"}]});
  assert.equal((await invoke("createAttendance",{employeeId:"foreign",date:workDate})).status,404);
  assert.equal((await invoke("updateAttendance",{employeeId:"foreign"},"legacy")).status,404);
  assert.equal((await invoke("updateAttendance",{calculationMode:"SHIFT"},"foreign")).status,404);
  assert.equal((await invoke("deleteAttendance",{},"foreign")).status,404); assert.equal(writes(calls).length,0);
});

test("serialization and unique conflicts return 409 instead of silently retrying a write", async () => {
  for (const errorCode of ["P2034","P2002"]) {
    const {invoke,calls}=load({errorCode}); assert.equal((await invoke("createAttendance",payload)).status,409); assert.equal(writes(calls).length,0);
  }
});


test("create-only manual POST inserts, rejects duplicates and never upserts", async () => {
  const body={employeeId:"emp",date:workDate,status:"ABSENT"};
  const grants=["hrm.attendance.create"];
  const existing=load({rows:[legacy],grants});
  assert.equal((await existing.invoke("createAttendance",body)).status,409);
  assert.equal(writes(existing.calls).length,0);
  assert.equal(existing.records[0].status,"PRESENT");
  const fresh=load({grants});
  const result=await fresh.invoke("createAttendance",body);
  assert.equal(result.status,201);assert.deepEqual(result.data,{id:"new"});
  assert.deepEqual(writes(fresh.calls).map(c=>c[0]),["create"]);
  assert.equal((await fresh.invoke("createAttendance",body)).status,409);
  assert.equal(writes(fresh.calls).length,1);
});
test("update-only success does not return attendance details without read permission", async () => {
  const ctx=load({rows:[legacy],grants:["hrm.attendance.update"]});
  const result=await ctx.invoke("updateAttendance",{status:"LATE"},"legacy");
  assert.equal(result.status,200);assert.deepEqual(result.data,{id:"legacy"});
});


test("direct driver serialization conflicts return 409, unrelated errors propagate", async () => {
  const {attendanceTransaction}=require("../../src/modules/hrm/attendance-persistence.service");
  for(const error of [Object.assign(new Error("TransactionWriteConflict"),{name:"DriverAdapterError"}),Object.assign(new Error("unique conflict"),{code:"23505"}),Object.assign(new Error("raw conflict"),{code:"P2010",meta:{code:"40001"}})]) {
    let attempts=0;
    await assert.rejects(attendanceTransaction({$transaction:async()=>{attempts++;throw error;}},()=>{}),{statusCode:409});assert.equal(attempts,1);
  }
  const unrelated=Object.assign(new Error("connection error"),{code:"08006"});
  await assert.rejects(attendanceTransaction({$transaction:async()=>{throw unrelated;}},()=>{}),error=>error===unrelated);
});
