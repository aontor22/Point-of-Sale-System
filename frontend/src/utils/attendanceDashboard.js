// Presentation only. Calculated metrics come exclusively from the server dashboard.
const states = { LEGACY: "Legacy record", CHECKED_IN: "Checked in", COMPLETED: "Completed",
  MISSING_CHECK_OUT: "Missing checkout", REVIEW_REQUIRED: "Review required" };
const sources = { MANUAL: "Manual", ADMIN_SHIFT: "Admin shift", PASSKEY: "Passkey", MIXED: "Mixed", UNKNOWN: "Unknown" };
export const isProtectedAttendance = row => row?.calculationState != null || row?.dashboard?.protected === true;
export function knownMinutes(value) {
  if (!Number.isSafeInteger(value) || value < 0) return "—";
  const h = Math.floor(value / 60), m = value % 60;
  return h ? `${h}h ${m}m` : `${m}m`;
}
export function attendanceDisplay(row) {
  const d = row.dashboard;
  const protectedRecord = isProtectedAttendance(row);
  const valid = d && Object.hasOwn(states, d.state) && (protectedRecord ? d.state !== "LEGACY" : d.state === "LEGACY");
  const calculated = protectedRecord && valid && d.state !== "REVIEW_REQUIRED";
  return {
    protected: protectedRecord,
    state: valid ? states[d.state] : protectedRecord ? "Review required" : "Legacy record",
    source: valid && Object.hasOwn(sources, d.source) ? sources[d.source] : protectedRecord ? "Unknown" : "Manual",
    shift: protectedRecord && typeof d?.shiftName === "string" && d.shiftName ? d.shiftName : "—",
    workDate: protectedRecord && typeof d?.workDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.workDate) ? d.workDate : null,
    timeZone: protectedRecord && typeof d?.timeZone === "string" && d.timeZone ? d.timeZone : null,
    deadline: calculated ? d.checkoutDeadline : null,
    checkInVerified: !!(calculated && d.checkInVerified === true),
    checkOutVerified: !!(calculated && d.checkOutVerified === true),
    net: calculated && d.state === "COMPLETED" ? knownMinutes(d.netWorkMinutes) : "—",
    late: calculated ? knownMinutes(d.lateMinutes) : "—",
    early: calculated && d.state === "COMPLETED" ? knownMinutes(d.earlyExitMinutes) : "—",
    overtime: calculated && d.state === "COMPLETED" ? knownMinutes(d.overtimeCandidateMinutes) : "—",
  };
}
export function formatDashboardPunch(value, zone) {
  if (value == null || !zone || !Number.isFinite(+new Date(value))) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", {timeZone: zone, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"}).format(new Date(value));
  } catch { return "—"; }
}
export const dashboardCards = [
  ["Checked in", "checkedIn"], ["Completed", "completed"], ["Missing checkout", "missingCheckout"],
  ["Review required", "reviewRequired"], ["Late", "late"], ["Early exit", "earlyExit"],
  ["Overtime candidates", "overtimeCandidates"], ["Passkey records", "passkey"], ["Mixed source", "mixed"],
];
export function pageDashboard(data) {
  if (data?.scope !== "CURRENT_PAGE") return null;
  if (!["records", ...dashboardCards.map(([,key]) => key)].every(key => Number.isSafeInteger(data[key]) && data[key] >= 0)) return null;
  return data;
}
// Explicitly export only the currently loaded page. Escape spreadsheet formulas and CSV delimiters.
const csvCell = value => {
  let text = String(value ?? "");
  if (/^[\s\uFEFF]*[=+\-@]|^[\t\r\n]/u.test(text)) text = `'${text}`;
  return `"${text.replaceAll('"', '""')}"`;
};
export function attendancePageCsv(rows) {
  const headers = ["Employee", "Employee ID", "Department", "Position", "Work date", "Shift", "Timezone", "Check in", "Check out", "Work hours", "Late", "Early exit", "Overtime candidate", "Source", "Record state", "Attendance status", "Location"];
  return [headers, ...rows.map(r => [r.empName, r.empCode, r.empDepartment, r.empRole, r.details.workDate || r.empDate,
    r.details.shift, r.details.timeZone, r.empCheckIn, r.empCheckOut, r.empWorkHours, r.details.late, r.details.early,
    r.details.overtime, r.details.source, r.details.state, r.empAttendanceStatus, r.empLocation])].map(line => line.map(csvCell).join(",")).join("\r\n");
}
