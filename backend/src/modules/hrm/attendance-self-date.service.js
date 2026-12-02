"use strict";

const { buildShiftWindow } = require("./attendance-calculation.service");
const { makeSnapshot, calculatedFields, ensureNewWorkDate } = require("./attendance-persistence.service");
const DAY = 86400000;
const dateString = value => new Date(value).toISOString().slice(0, 10);
const utcDate = value => new Date(`${value}T00:00:00.000Z`);
const localDate = (now, timeZone) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", {
    timeZone, calendar: "iso8601", numberingSystem: "latn", year: "numeric", month: "2-digit", day: "2-digit"
  }).formatToParts(now).map(p => [p.type, p.value]));
  return `${parts.year.padStart(4, "0")}-${parts.month}-${parts.day}`;
};
const unavailable = (reason, workDate = null, shift = null) => ({ nextAction: null, reason, workDate, shift });
const shiftView = (snapshot, window) => ({ name: snapshot.shiftName, timeZone: snapshot.timeZone, window });

// Read-only resolver. All eligibility is rechecked by the existing punch service
// during challenge issuance and verification. No provisional absence is written.
async function resolveSelfWorkDate(db, owner, now) {
  const utc = utcDate(dateString(now));
  const employee = { companyId: owner.companyId, employeeId: owner.employeeId };
  const open = await db.attendance.findMany({ where: { ...employee, checkOut: null,
    calculationState: { not: null }, date: { gte: new Date(+utc - 3 * DAY), lte: new Date(+utc + 3 * DAY) } },
    select: { date: true, checkIn: true, shiftSnapshot: true }, take: 8 });
  if (open.length >= 8) return unavailable("REVIEW_REQUIRED");
  const live = open.filter(row => !Number.isFinite(row.shiftSnapshot?.window?.checkOutClosesMs) || row.shiftSnapshot.window.checkOutClosesMs >= +now);
  if (live.length > 1) return unavailable("AMBIGUOUS_SHIFT");
  if (live.length === 1) {
    const row = live[0], snapshot = row.shiftSnapshot;
    const workDate = dateString(row.date);
    if (snapshot?.version !== 1 || !snapshot.window || snapshot.workDate !== workDate || !row.checkIn)
      return unavailable("REVIEW_REQUIRED", workDate);
    try {
      // Checkout cannot be at or before check-in, including same-millisecond requests.
      if (+row.checkIn === +now) {
        const fields = calculatedFields(snapshot, row.checkIn, null, now);
        return unavailable("WAIT_FOR_CHECKOUT", workDate, shiftView(snapshot, fields.window));
      }
      const fields = calculatedFields(snapshot, row.checkIn, now, now);
      return { nextAction: "CHECK_OUT", reason: "READY", workDate, shift: shiftView(snapshot, fields.window) };
    } catch (error) {
      if ([400, 409].includes(error.statusCode)) return unavailable("REVIEW_REQUIRED", workDate);
      throw error;
    }
  }
  let snapshot, today, windows;
  try {
    snapshot = await makeSnapshot(db, owner.companyId, owner.employeeId, utc);
    today = localDate(now, snapshot.timeZone);
    const local = +utcDate(today);
    windows = [-1, 0, 1].map(delta => {
      const workDate = dateString(local + delta * DAY);
      return buildShiftWindow({ ...snapshot, workDate });
    });
  } catch (error) {
    if (error.statusCode === 400 || error instanceof RangeError) return unavailable("SHIFT_UNAVAILABLE");
    throw error;
  }
  const candidates = windows.filter(w => w.checkInOpensMs <= +now && +now <= w.checkInClosesMs);
  if (candidates.length > 1) return unavailable("AMBIGUOUS_SHIFT");
  if (!candidates.length) return unavailable("OUTSIDE_CHECK_IN_WINDOW", today, shiftView(snapshot, windows[1]));
  const window = candidates[0];
  try { await ensureNewWorkDate(db, owner.companyId, owner.employeeId, utcDate(window.workDate)); }
  catch (error) {
    if (error.statusCode === 409) return unavailable("ATTENDANCE_EXISTS", window.workDate, shiftView(snapshot, window));
    throw error;
  }
  return { nextAction: "CHECK_IN", reason: "READY", workDate: window.workDate, shift: shiftView(snapshot, window) };
}
module.exports = { resolveSelfWorkDate };
