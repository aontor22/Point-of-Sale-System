"use strict";

const DAY = 86400000;
const MAX_MATCHES = 20;
function canonicalDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value ? date : null;
}
function midnight(value) {
  return value instanceof Date && Number.isFinite(+value) && +value % DAY === 0;
}

// The existing calendar forms store YYYY-MM-DD as UTC midnight. Do not
// reinterpret legacy timestamp dates using the host's timezone. Fractional
// leave has no per-day schedule in the existing model; it requires review.
// This describes a calendar expectation, NOT an attendance or payroll result.
async function attendanceCalendar(db, owner, workDate) {
  const day = canonicalDate(workDate);
  if (!day) return null;
  if (!owner?.companyId || !owner?.employeeId) throw new Error("Attendance calendar owner required.");
  const next = new Date(+day + DAY);
  const [holidays, leaves] = await Promise.all([
    db.holiday.findMany({ where: { companyId: owner.companyId, status: true,
      holidayDate: { gte: day, lt: next } }, select: { holidayDate: true },
      orderBy: { id: "asc" }, take: MAX_MATCHES + 1 }),
    db.leaveRequest.findMany({ where: { companyId: owner.companyId, employeeId: owner.employeeId,
      status: "APPROVED", startDate: { lt: next }, endDate: { gte: day } },
      select: { startDate: true, endDate: true, totalDays: true }, orderBy: { id: "asc" }, take: MAX_MATCHES + 1 }),
  ]);
  const holiday = holidays.some(row => midnight(row.holidayDate) && +row.holidayDate === +day);
  const holidayReview = holidays.length > MAX_MATCHES || holidays.some(row => !midnight(row.holidayDate) || +row.holidayDate !== +day);
  const fullDay = row => {
    if (!midnight(row.startDate) || !midnight(row.endDate) || +row.startDate > +day || +row.endDate < +day) return false;
    const days = (+row.endDate - +row.startDate) / DAY + 1;
    // Prisma Decimal is converted only for exact positive integer comparison.
    const total = Number(row.totalDays);
    return Number.isSafeInteger(days) && days > 0 && Number.isSafeInteger(total) && total === days;
  };
  const leaveReview = leaves.length > 1 || leaves.some(row => !fullDay(row));
  const leave = leaves.length === 1 && !leaveReview ? "APPROVED_FULL_DAY" : leaveReview ? "REVIEW_REQUIRED" : "NONE";
  const reviewRequired = holidayReview || leaveReview;
  return { workDate, holiday, leave, reviewRequired,
    expectation: reviewRequired ? "REVIEW_REQUIRED" : holiday ? "HOLIDAY" : leave === "APPROVED_FULL_DAY" ? "APPROVED_LEAVE" : "NO_CALENDAR_EXEMPTION" };
}
module.exports = { attendanceCalendar };
