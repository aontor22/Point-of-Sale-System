"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { attendanceCalendar } = require("../../src/modules/hrm/attendance-calendar.service");
const { createPunchService } = require("../../src/modules/hrm/attendance-passkey-punch.service");
const { fixture, session, origin, rpID, workDate } = require("../helpers/attendancePunchFixture");
const day = s => new Date(`${s}T00:00:00Z`);
const owner = { companyId: session.companyId, employeeId: session.employeeId };
const holiday = (date = workDate, override = {}) => ({ id: "h", companyId: owner.companyId, holidayDate: day(date), status: true, ...override });
const leave = (override = {}) => ({ id: "l", ...owner, status: "APPROVED", startDate: day("2026-12-01"), endDate: day("2026-12-03"), totalDays: "3.00", ...override });
const read = (f, date = workDate) => attendanceCalendar(f.db, owner, date);
const self = f => createPunchService({ db: f.db, clock: () => f.now, env: { NODE_ENV: "test", FRONTEND_URL: origin, ATTENDANCE_PASSKEY_ENABLED: "true", ATTENDANCE_PASSKEY_ORIGIN: origin, ATTENDANCE_PASSKEY_RP_ID: rpID } }).status({ session, origin });

test("calendar null for unresolved date and rejects impossible dates without queries", async () => {
  const db = { holiday: { findMany: () => assert.fail() }, leaveRequest: { findMany: () => assert.fail() } };
  for (const date of [null, undefined, "2026-02-30", "2026-12-02T00:00:00Z"]) assert.equal(await attendanceCalendar(db, owner, date), null);
  await assert.rejects(() => attendanceCalendar(db, {}, workDate), /owner required/);
});
test("active company holiday only, exact calendar date, no private fields", async () => {
  const f = fixture(); f.holidays.push(holiday(workDate, { companyId: "other" }), holiday(workDate, { status: false }), holiday("2026-12-03"));
  assert.equal((await read(f)).expectation, "NO_CALENDAR_EXEMPTION");
  f.holidays.push(holiday(workDate, { title: "private title", note: "private note" }));
  assert.deepEqual(await read(f), { workDate, holiday: true, leave: "NONE", reviewRequired: false, expectation: "HOLIDAY" });
});
test("approved full-day employee leave includes both endpoints, excludes other owners and statuses", async () => {
  const f = fixture(); f.leaves.push(leave({ companyId: "other" }), leave({ employeeId: "other" }), ...["PENDING", "REJECTED", "CANCELLED"].map(status => leave({ status })));
  assert.equal((await read(f)).leave, "NONE"); f.leaves.push(leave({ reason: "private reason" }));
  for (const date of ["2026-12-01", workDate, "2026-12-03"]) assert.deepEqual(await read(f, date), { workDate: date, holiday: false, leave: "APPROVED_FULL_DAY", reviewRequired: false, expectation: "APPROVED_LEAVE" });
  for (const date of ["2026-11-30", "2026-12-04"]) assert.equal((await read(f, date)).leave, "NONE");
});
test("overlapping holiday and approved leave preserve both flags without double counting", async () => {
  const f = fixture(); f.holidays.push(holiday()); f.leaves.push(leave());
  assert.deepEqual(await read(f), { workDate, holiday: true, leave: "APPROVED_FULL_DAY", reviewRequired: false, expectation: "HOLIDAY" });
});
test("fractional, inconsistent or noncanonical leave and overlapping approvals require review", async () => {
  for (const extra of [{ totalDays: "0.5" }, { totalDays: "2" }, { totalDays: "NaN" }, { startDate: new Date("2026-12-01T05:00:00Z") }]) {
    const f = fixture(); f.leaves.push(leave(extra)); assert.equal((await read(f)).expectation, "REVIEW_REQUIRED");
  }
  const f = fixture(); f.leaves.push(leave(), leave({ id: "l2" })); assert.equal((await read(f)).leave, "REVIEW_REQUIRED");
});
test("legacy non-midnight holiday and excessive matches require review", async () => {
  const f = fixture(); f.holidays.push(holiday(workDate, { holidayDate: new Date(`${workDate}T06:00:00Z`) }));
  assert.equal((await read(f)).expectation, "REVIEW_REQUIRED");
  f.holidays.length = 0; for (let i = 0; i < 22; i++) f.holidays.push(holiday(workDate, { id: String(i) }));
  assert.equal((await read(f)).reviewRequired, true);
});
test("self status uses selected date and never writes or blocks actual work on holiday or leave", async () => {
  const f = fixture(); f.holidays.push(holiday()); f.leaves.push(leave());
  const r = await self(f); assert.equal(r.calendar.expectation, "HOLIDAY"); assert.equal(r.canPunch, true); assert.equal(f.rows.length, 0); assert.equal(f.challenges.length, 0);
  const o = await f.options({ workDate: undefined }); await f.verify(o); f.setTime(`${workDate}T03:32:00Z`);
  const after = await self(f); assert.equal(after.nextAction, "CHECK_OUT"); assert.equal(after.calendar.expectation, "HOLIDAY");
  await f.verify(await f.options({ purpose: "CHECK_OUT", workDate: undefined })); assert.equal(f.rows.length, 1); assert.equal(f.rows[0].calculationState, "COMPLETED");
});
test("overnight checkout uses previous work date even after leave is approved or shift removed", async () => {
  const f = fixture({ shiftOverride: { startTime: "22:00", endTime: "06:00" } }); f.setTime(`${workDate}T16:00:00Z`);
  await f.verify(await f.options({ workDate: undefined })); f.leaves.push(leave()); f.holidays.push(holiday("2026-12-03")); f.employee.shift = null; f.setTime("2026-12-03T00:00:00Z");
  const r = await self(f); assert.equal(r.workDate, workDate); assert.equal(r.calendar.expectation, "APPROVED_LEAVE"); assert.equal(r.nextAction, "CHECK_OUT");
});
test("outside entry window supplies calendar context without inventing absence; unresolved date returns null", async () => {
  const f = fixture(); f.setTime(`${workDate}T06:00:00Z`); f.holidays.push(holiday());
  const r = await self(f); assert.equal(r.reason, "OUTSIDE_CHECK_IN_WINDOW"); assert.equal(r.calendar.expectation, "HOLIDAY"); assert.equal(r.nextAction, null); assert.equal(f.rows.length, 0);
  f.employee.shift = null; assert.equal((await self(f)).calendar, null);
});
