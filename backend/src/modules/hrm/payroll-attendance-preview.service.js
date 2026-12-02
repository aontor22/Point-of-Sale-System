"use strict";

const { attendanceDashboard } = require("./attendance-dashboard.service");
const { calculateAttendance } = require("./attendance-calculation.service");
const MAX_RECORDS = 128;
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);

function monthBounds(month) {
  if (typeof month !== "string" || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) || month === "9999-12") {
    fail(409, "Payroll month must be a canonical YYYY-MM month; review the existing payroll");
  }
  const start = new Date(`${month}-01T00:00:00.000Z`);
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return { start, end };
}

// A review never trusts browser totals, current shift assignments, or a
// candidate that contradicts the original recorded shift window or punches.
// Recalculation is validation only: never rewrite historical stored values.
function previewRow(row, asOf) {
  const d = attendanceDashboard(row, asOf);
  let state = d.state;
  if (state === "COMPLETED") {
    try {
      const s = row.shiftSnapshot;
      const result = calculateAttendance({ workDate: s.workDate, shift: s.shift, timeZone: s.timeZone,
        checkIn: row.checkIn, checkOut: row.checkOut, asOf });
      if (result.state !== "COMPLETED" || result.status !== row.status ||
          Object.keys(result.window).some(key => result.window[key] !== s.window[key]) ||
          ["workMinutes", "lateMinutes", "earlyExitMinutes", "overtimeCandidateMinutes"].some(key => result[key] !== row[key])) {
        state = "REVIEW_REQUIRED";
      }
    } catch (error) {
      if (error.statusCode !== 400) throw error;
      state = "REVIEW_REQUIRED";
    }
  }
  const completed = state === "COMPLETED";
  return { attendanceId: row.id, recordedDate: row.date.toISOString(), workDate: d.workDate,
    state, source: state === "REVIEW_REQUIRED" ? "UNKNOWN" : d.source,
    netWorkMinutes: completed ? d.netWorkMinutes : null,
    overtimeCandidateMinutes: completed ? d.overtimeCandidateMinutes : null,
    lateMinutes: completed ? d.lateMinutes : null, earlyExitMinutes: completed ? d.earlyExitMinutes : null };
}

async function payrollAttendancePreviewTx(tx, { companyId, payrollId, asOf }) {
  if (!validId(companyId)) fail(403, "Company context required");
  if (!validId(payrollId)) fail(400, "Invalid payroll ID");
  if (!(asOf instanceof Date) || !Number.isFinite(+asOf)) throw new Error("Server clock required");
  const payroll = await tx.payroll.findFirst({ where: { id: payrollId, companyId }, select: {
    id: true, employeeId: true, payrollMonth: true, paymentStatus: true, accountingStatus: true,
  } });
  if (!payroll) fail(404, "Payroll not found");
  const employee = await tx.employee.findFirst({ where: { id: payroll.employeeId, companyId }, select: { id: true } });
  if (!employee) fail(409, "Payroll employee requires company-scope review");
  const { start, end } = monthBounds(payroll.payrollMonth);
  const rows = await tx.attendance.findMany({ where: { companyId, employeeId: employee.id, date: { gte: start, lt: end } },
    select: { id: true, date: true, checkIn: true, checkOut: true, status: true, calculationState: true,
      shiftSnapshot: true, workMinutes: true, lateMinutes: true, earlyExitMinutes: true, overtimeCandidateMinutes: true },
    orderBy: [{ date: "asc" }, { id: "asc" }], take: MAX_RECORDS + 1 });
  // Never return a partial month as a complete total.
  if (rows.length > MAX_RECORDS) fail(409, "Too many attendance records for this payroll month; review duplicates");
  const records = rows.map(row => previewRow(row, asOf));
  const summary = { records: records.length, completed: 0, legacy: 0, checkedIn: 0, missingCheckout: 0,
    reviewRequired: 0, knownNetWorkRecords: 0, netWorkMinutes: 0, overtimeCandidateRecords: 0, overtimeCandidateMinutes: 0 };
  for (const row of records) {
    if (row.state === "LEGACY") summary.legacy++;
    if (row.state === "CHECKED_IN") summary.checkedIn++;
    if (row.state === "MISSING_CHECK_OUT") summary.missingCheckout++;
    if (row.state === "REVIEW_REQUIRED") summary.reviewRequired++;
    if (row.state === "COMPLETED") {
      summary.completed++;
      summary.knownNetWorkRecords++;
      summary.netWorkMinutes += row.netWorkMinutes;
      summary.overtimeCandidateMinutes += row.overtimeCandidateMinutes;
      if (row.overtimeCandidateMinutes > 0) summary.overtimeCandidateRecords++;
    }
  }
  return { scope: "RECORDED_PAYROLL_MONTH", asOf: asOf.toISOString(), payroll,
    period: { start: start.toISOString(), endExclusive: end.toISOString(), basis: "UTC_STORED_DATE" },
    payrollLocked: payroll.accountingStatus !== "UNPOSTED" || payroll.paymentStatus !== "PENDING",
    reviewRequired: summary.legacy + summary.checkedIn + summary.missingCheckout + summary.reviewRequired > 0,
    summary, records };
}

async function payrollAttendancePreview(db, args) {
  // Keep validation outside the transaction for the original public contract.
  if (!validId(args.companyId)) fail(403, "Company context required");
  if (!validId(args.payrollId)) fail(400, "Invalid payroll ID");
  if (!(args.asOf instanceof Date) || !Number.isFinite(+args.asOf)) throw new Error("Server clock required");
  return db.$transaction(tx => payrollAttendancePreviewTx(tx, args), { isolationLevel: "RepeatableRead" });
}

async function getPayrollAttendancePreview(req, res, next) {
  try {
    res.setHeader("Cache-Control", "no-store");
    const data = await payrollAttendancePreview(require("../../config/prisma"), {
      companyId: req.user?.companyId, payrollId: req.params.id, asOf: new Date(),
    });
    return res.status(200).json({ success: true, message: "Payroll attendance preview fetched successfully", data });
  } catch (error) { next(error); }
}

module.exports = { payrollAttendancePreview, payrollAttendancePreviewTx, previewRow, monthBounds, getPayrollAttendancePreview };
