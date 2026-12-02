"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { buildShiftWindow, calculateAttendance } = require("../../src/modules/hrm/attendance-calculation.service");

const shift = Object.freeze({ startTime: "09:00", endTime: "18:00", breakMinutes: 60, lateGraceMinutes: 30, earlyCheckInMinutes: 30, maxLateCheckInMinutes: 120, earlyExitGraceMinutes: 0, maxLateCheckOutMinutes: 120 });
const workDate = "2026-12-02";
const time = (hhmm, day = workDate) => `${day}T${hhmm}:00+06:00`;
const calc = (options = {}) => calculateAttendance({ workDate, shift, asOf: time("20:01"), ...options });
const reject = (options, code) => assert.throws(() => calc(options), { code });

test("Dhaka shift windows are exact UTC instants independent of host timezone", () => {
  const w = buildShiftWindow({ workDate, shift });
  assert.deepEqual([w.checkInOpensMs, w.startMs, w.onTimeUntilMs, w.checkInClosesMs, w.endMs, w.checkOutClosesMs].map(x => new Date(x).toISOString()), ["2026-12-02T02:30:00.000Z", "2026-12-02T03:00:00.000Z", "2026-12-02T03:30:00.000Z", "2026-12-02T05:00:00.000Z", "2026-12-02T12:00:00.000Z", "2026-12-02T14:00:00.000Z"]);
  assert.equal(w.scheduledWorkMinutes, 480);
});
test("entry opening is inclusive and one millisecond early is rejected", () => {
  assert.equal(calc({ checkIn: time("08:30") }).status, "PRESENT");
  reject({ checkIn: "2026-12-02T08:29:59.999+06:00" }, "CHECK_IN_OUTSIDE_WINDOW");
});
test("30-minute grace is inclusive and one millisecond later is late", () => {
  assert.equal(calc({ checkIn: time("09:30") }).lateMinutes, 0);
  const r = calc({ checkIn: "2026-12-02T09:30:00.001+06:00" });
  assert.equal(r.status, "LATE"); assert.equal(r.lateMinutes, 31);
});
test("maximum late check-in is inclusive", () => {
  assert.equal(calc({ checkIn: time("11:00") }).lateMinutes, 120);
  reject({ checkIn: "2026-12-02T11:00:00.001+06:00" }, "CHECK_IN_OUTSIDE_WINDOW");
});
test("no punch remains pending until the deadline has strictly passed", () => {
  assert.equal(calc({ asOf: time("11:00") }).state, "PENDING");
  assert.equal(calc({ asOf: "2026-12-02T11:00:00.001+06:00" }).state, "ABSENT");
});
test("missing checkout is not automatically absent or assigned fabricated hours", () => {
  const a = calc({ checkIn: time("09:00"), asOf: time("20:00") });
  assert.equal(a.state, "CHECKED_IN"); assert.equal(a.workMinutes, null);
  const b = calc({ checkIn: time("09:00") });
  assert.equal(b.state, "MISSING_CHECK_OUT"); assert.equal(b.status, "PRESENT"); assert.equal(b.workMinutes, null);
});
test("work time deducts scheduled break once and never becomes negative", () => {
  assert.equal(calc({ checkIn: time("09:00"), checkOut: time("18:00") }).workMinutes, 480);
  assert.equal(calc({ checkIn: time("09:00"), checkOut: time("09:15") }).workMinutes, 0);
});
test("early exit grace is inclusive, flags independent of entry status", () => {
  const s = { ...shift, earlyExitGraceMinutes: 10 };
  assert.equal(calc({ shift: s, checkIn: time("09:00"), checkOut: time("17:50") }).isEarlyExit, false);
  const r = calc({ shift: s, checkIn: time("09:45"), checkOut: time("17:49") });
  assert.equal(r.status, "LATE"); assert.equal(r.earlyExitMinutes, 11);
});
test("checkout close is inclusive and later punches rejected", () => {
  assert.equal(calc({ checkIn: time("09:00"), checkOut: time("20:00") }).state, "COMPLETED");
  reject({ checkIn: time("09:00"), checkOut: "2026-12-02T20:00:00.001+06:00" }, "CHECK_OUT_OUTSIDE_WINDOW");
});
test("overtime is candidate only, bounded by after-shift time and net surplus", () => {
  assert.equal(calc({ checkIn: time("09:00"), checkOut: time("19:00") }).overtimeCandidateMinutes, 60);
  assert.equal(calc({ checkIn: time("10:00"), checkOut: time("19:00") }).overtimeCandidateMinutes, 0);
  assert.equal(calc({ checkIn: time("08:30"), checkOut: time("18:00") }).overtimeCandidateMinutes, 0);
});
test("overnight shift uses the starting work date and next-day checkout", () => {
  const r = calc({ shift: { ...shift, startTime: "22:00", endTime: "06:00" }, checkIn: time("22:00"), checkOut: time("06:00", "2026-12-03"), asOf: time("08:00", "2026-12-03") });
  assert.equal(r.window.overnight, true); assert.equal(r.window.workDate, workDate); assert.equal(r.workMinutes, 420);
  assert.equal(new Date(r.window.checkOutClosesMs).toISOString(), "2026-12-03T02:00:00.000Z");
});
test("early entry crossing previous midnight belongs to explicit work date", () => {
  const r = calc({ shift: { ...shift, startTime: "00:15", endTime: "08:15" }, checkIn: time("23:45", "2026-12-01"), checkOut: time("08:15") });
  assert.equal(r.window.workDate, workDate); assert.equal(r.status, "PRESENT");
});
test("zero-minute policy respects exact boundaries", () => {
  const s = { ...shift, earlyCheckInMinutes: 0, lateGraceMinutes: 0, maxLateCheckInMinutes: 0, maxLateCheckOutMinutes: 0, breakMinutes: 0 };
  assert.equal(calc({ shift: s, checkIn: time("09:00"), checkOut: time("18:00") }).workMinutes, 540);
  reject({ shift: s, checkIn: time("09:01") }, "CHECK_IN_OUTSIDE_WINDOW");
});
test("invalid and timezone-less timestamps, dates and zones are rejected", () => {
  for (const opts of [{ checkIn: "2026-12-02T09:00" }, { checkIn: "2026-02-30T09:00:00+06:00" }, { workDate: "2026-02-30" }, { timeZone: "Invalid/Zone" }, { asOf: undefined }]) reject(opts, "INVALID_ATTENDANCE_INPUT");
});
test("checkout without check-in, reversed order and future punches are rejected", () => {
  reject({ checkOut: time("18:00") }, "CHECK_IN_REQUIRED");
  reject({ checkIn: time("09:00"), checkOut: time("08:59") }, "INVALID_PUNCH_ORDER");
  reject({ checkIn: time("09:00"), checkOut: time("18:00"), asOf: time("17:00") }, "FUTURE_PUNCH");
});
test("malformed shift and incompatible policy are rejected", () => {
  for (const s of [{ ...shift, endTime: "09:00" }, { ...shift, startTime: "9:00" }, { ...shift, lateGraceMinutes: -1 }]) reject({ shift: s }, "INVALID_ATTENDANCE_INPUT");
  for (const s of [{ ...shift, maxLateCheckInMinutes: 10 }, { ...shift, breakMinutes: 540 }, { ...shift, endTime: "10:00" }]) reject({ shift: s }, "INVALID_SHIFT_POLICY");
});
test("different company timezone is respected and ambiguous DST start rejected", () => {
  const w = buildShiftWindow({ workDate, shift, timeZone: "America/New_York" });
  assert.equal(new Date(w.startMs).toISOString(), "2026-12-02T14:00:00.000Z");
  for (const [date, startTime] of [["2026-11-01", "01:30"], ["2026-03-08", "02:30"]]) {
    assert.throws(() => buildShiftWindow({ workDate: date, shift: { ...shift, startTime }, timeZone: "America/New_York" }), { code: "AMBIGUOUS_SHIFT_TIME" });
  }
});
test("pure computation does not mutate snapshot or trust a supplied workMinutes/status", () => {
  const r = calc({ checkIn: time("09:00"), checkOut: time("18:00"), workMinutes: 999, status: "ABSENT" });
  assert.equal(r.workMinutes, 480); assert.equal(r.status, "PRESENT"); assert.equal(shift.breakMinutes, 60);
});
