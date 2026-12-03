"use strict";

const DAY = 86400000;
const calendarDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value ? date : null;
};
const instant = value => value == null ? NaN : +new Date(value);
const minutes = value => Number.isSafeInteger(value) && value >= 0 ? value : null;
const verified = (proof, timestamp) => proof?.method === "WEBAUTHN" &&
  Number.isFinite(instant(timestamp)) && instant(proof.verifiedAt) === instant(timestamp);

// Canonical calculated work dates are UTC midnight, independent of host timezone.
// Keep the original date filter for legacy rows and non-calendar timestamp requests.
function dashboardDateWhere(startDate, endDate, legacyWhere) {
  const start = calendarDate(startDate), end = calendarDate(endDate);
  if ((!start && startDate) || (!end && endDate) || (!start && !end)) return legacyWhere;
  return { OR: [
    { calculationState: null, ...legacyWhere },
    { calculationState: { not: null }, date: {
      ...(start && { gte: start }), ...(end && { lt: new Date(+end + DAY) }),
    } },
  ] };
}

// Presentation only: never write a provisional state or recalculate stored payroll metrics.
function attendanceDashboard(row, asOf) {
  if (row.calculationState == null) return {
    state: "LEGACY", source: "MANUAL", protected: false,
    workDate: null, shiftName: null, timeZone: null, checkoutDeadline: null,
    checkInVerified: false, checkOutVerified: false,
    lateMinutes: null, earlyExitMinutes: null, overtimeCandidateMinutes: null,
    netWorkMinutes: null,
  };
  const snapshot = row.shiftSnapshot;
  const date = calendarDate(snapshot?.workDate);
  const deadline = snapshot?.window?.checkOutClosesMs;
  const entry = instant(row.checkIn), exit = instant(row.checkOut), now = instant(asOf);
  const valid = snapshot?.version === 1 && date && +date === instant(row.date) &&
    typeof snapshot.timeZone === "string" && snapshot.timeZone.length > 0 &&
    Number.isSafeInteger(deadline) && Number.isFinite(+new Date(deadline)) &&
    Number.isFinite(entry) && Number.isFinite(now) && entry <= now && deadline >= entry;
  const completed = valid && row.calculationState === "COMPLETED" &&
    Number.isFinite(exit) && exit > entry && exit <= deadline && exit <= now;
  const open = valid && ["CHECKED_IN", "MISSING_CHECK_OUT"].includes(row.calculationState) && row.checkOut == null;
  const state = completed ? "COMPLETED" : open ? (now > deadline ? "MISSING_CHECK_OUT" : "CHECKED_IN") : "REVIEW_REQUIRED";
  const checkInVerified = !!(state !== "REVIEW_REQUIRED" && verified(snapshot.checkInVerification, row.checkIn));
  const checkOutVerified = !!(completed && verified(snapshot.checkOutVerification, row.checkOut));
  const source = state === "REVIEW_REQUIRED" ? "UNKNOWN" : completed && checkInVerified !== checkOutVerified ? "MIXED" :
    checkInVerified || checkOutVerified ? "PASSKEY" : "ADMIN_SHIFT";
  return {
    state, source, protected: true,
    workDate: date ? snapshot.workDate : null,
    shiftName: typeof snapshot?.shiftName === "string" ? snapshot.shiftName : null,
    timeZone: typeof snapshot?.timeZone === "string" ? snapshot.timeZone : null,
    checkoutDeadline: valid ? new Date(deadline).toISOString() : null,
    checkInVerified, checkOutVerified,
    lateMinutes: state === "REVIEW_REQUIRED" ? null : minutes(row.lateMinutes),
    earlyExitMinutes: completed ? minutes(row.earlyExitMinutes) : null,
    overtimeCandidateMinutes: completed ? minutes(row.overtimeCandidateMinutes) : null,
    netWorkMinutes: completed ? minutes(row.workMinutes) : null,
  };
}

function dashboardPageSummary(rows) {
  const summary = { scope: "CURRENT_PAGE", records: rows.length, checkedIn: 0, completed: 0,
    missingCheckout: 0, reviewRequired: 0, late: 0, earlyExit: 0, overtimeCandidates: 0,
    netWorkMinutes: 0, knownNetWorkRecords: 0, passkey: 0, mixed: 0, manual: 0, adminShift: 0 };
  for (const { dashboard: d } of rows) {
    if (d.state === "CHECKED_IN") summary.checkedIn++;
    if (d.state === "COMPLETED") summary.completed++;
    if (d.state === "MISSING_CHECK_OUT") summary.missingCheckout++;
    if (d.state === "REVIEW_REQUIRED") summary.reviewRequired++;
    if (d.lateMinutes > 0) summary.late++;
    if (d.earlyExitMinutes > 0) summary.earlyExit++;
    if (d.overtimeCandidateMinutes > 0) summary.overtimeCandidates++;
    if (d.netWorkMinutes != null) { summary.netWorkMinutes += d.netWorkMinutes; summary.knownNetWorkRecords++; }
    if (d.source === "PASSKEY") summary.passkey++;
    if (d.source === "MIXED") summary.mixed++;
    if (d.source === "MANUAL") summary.manual++;
    if (d.source === "ADMIN_SHIFT") summary.adminShift++;
  }
  return summary;
}
// Count employees, not attendance rows. Status filters and pagination affect the
// table only. This is recorded attendance coverage, not a scheduled-work rate.
async function dashboardStaffSummary(db, employeeWhere, dateWhere) {
  const records = { companyId: employeeWhere.companyId, ...dateWhere };
  const countStatus = status => db.employee.count({ where: {
    ...employeeWhere, attendance: { some: { ...records, status } },
  } });
  const [totalEmployees, present, absent, late, onLeave, unrecorded] = await Promise.all([
    db.employee.count({ where: employeeWhere }),
    countStatus({ in: ["PRESENT", "LATE", "HALF_DAY"] }),
    countStatus("ABSENT"),
    countStatus("LATE"),
    countStatus("ON_LEAVE"),
    db.employee.count({ where: { ...employeeWhere, attendance: { none: records } } }),
  ]);
  return { totalEmployees, present, absent, late, onLeave, unrecorded,
    attendanceRate: totalEmployees ? present / totalEmployees : 0,
    attendanceRateBasis: "MATCHED_STAFF_RECORDED_ATTENDANCE" };
}
module.exports = { attendanceDashboard, dashboardPageSummary, dashboardDateWhere, dashboardStaffSummary };
