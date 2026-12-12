// Review UI consumes server-validated records; never infer payable amounts.
export const REVIEW_READ = ["hrm.attendance.view", "hrm.payroll.view"];
export const REVIEW_WRITE = [...REVIEW_READ, "hrm.overtime.decide"];
export const PAYROLL_OVERTIME_WRITE = [...REVIEW_READ, "hrm.overtime.apply"];
export const CORRECTION_REQUEST = [...REVIEW_READ, "hrm.overtime.correction.request"];
export const CORRECTION_REVIEW = [...REVIEW_READ, "hrm.overtime.correction.review"];
export const CORRECTION_APPLY = [...REVIEW_READ, "hrm.overtime.correction.apply"];
const integer = v => Number.isSafeInteger(v) && v >= 0;
const id = v => typeof v === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(v);
const states = ["LEGACY", "CHECKED_IN", "COMPLETED", "MISSING_CHECK_OUT", "REVIEW_REQUIRED"];
const sources = ["MANUAL", "ADMIN_SHIFT", "PASSKEY", "MIXED", "UNKNOWN"];
const iso = v => typeof v === "string" && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
const date = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && iso(`${v}T00:00:00.000Z`);
export function validReviewRecord(r) {
  return !!r && id(r.attendanceId) && iso(r.recordedDate) && (r.workDate === null || date(r.workDate)) &&
    states.includes(r.state) && sources.includes(r.source) &&
    [r.netWorkMinutes, r.overtimeCandidateMinutes, r.lateMinutes, r.earlyExitMinutes].every(v => r.state === "COMPLETED" ? integer(v) : v === null) &&
    (r.state !== "COMPLETED" || (date(r.workDate) && r.overtimeCandidateMinutes <= r.netWorkMinutes));
}
export function overtimeReview(data, attendanceId) {
  if (!validReviewRecord(data?.record) || data.record.attendanceId !== attendanceId || data.payable !== false || typeof data.eligible !== "boolean") return null;
  const candidate = data.record.overtimeCandidateMinutes;
  const d = data.decision;
  if (d === null) {
    if (data.eligible !== (data.record.state === "COMPLETED" && integer(candidate) && candidate > 0 && candidate <= 720)) return null;
  } else if (!d || data.eligible || !id(d.id) || d.attendanceId !== attendanceId || !integer(d.candidateMinutes) || d.candidateMinutes < 1 || d.candidateMinutes > 720 || !integer(d.approvedMinutes) || d.approvedMinutes > d.candidateMinutes || !id(d.decidedById) || !iso(d.decidedAt) || !validReason(d.reason) || !(d.decision === "APPROVED" ? d.approvedMinutes > 0 : d.decision === "REJECTED" && d.approvedMinutes === 0)) return null;
  return data;
}
function validReason(reason) {
  // Reject control characters with the same range as the backend.
  return typeof reason === "string" && !!reason.trim() && [...reason.trim()].length <= 500 && ![...reason].some(ch => ch.charCodeAt(0) < 32 || ch.charCodeAt(0) === 127);
}
export function decisionPayload(decision, minutes, reason, candidate) {
  if (!integer(candidate) || candidate < 1 || candidate > 720 || !validReason(reason)) return null;
  if (decision === "REJECTED") return { decision, approvedMinutes: 0, reason: reason.trim() };
  if (decision !== "APPROVED" || typeof minutes !== "string" || !/^\d{1,3}$/.test(minutes)) return null;
  const approvedMinutes = Number(minutes);
  if (!integer(approvedMinutes) || approvedMinutes < 1 || approvedMinutes > candidate) return null;
  return { decision, approvedMinutes, reason: reason.trim() };
}
export function payrollReview(data, payrollId) {
  const p = data?.payroll, s = data?.summary, rows = data?.records;
  if (data?.scope !== "RECORDED_PAYROLL_MONTH" || p?.id !== payrollId || !id(p.employeeId) || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(p.payrollMonth) || !iso(data.asOf) || !iso(data.period?.start) || !iso(data.period?.endExclusive) || data.period.basis !== "UTC_STORED_DATE" || typeof data.payrollLocked !== "boolean" || typeof data.reviewRequired !== "boolean" || !Array.isArray(rows) || rows.length > 128 || !rows.every(validReviewRecord) || new Set(rows.map(r => r.attendanceId)).size !== rows.length) return null;
  const start = `${p.payrollMonth}-01T00:00:00.000Z`;
  const end = new Date(start); end.setUTCMonth(end.getUTCMonth() + 1);
  if (data.period.start !== start || data.period.endExclusive !== end.toISOString() || rows.some(r => r.recordedDate < start || r.recordedDate >= data.period.endExclusive)) return null;
  const completed = rows.filter(r => r.state === "COMPLETED");
  const expected = { records: rows.length, completed: completed.length, legacy: rows.filter(r => r.state === "LEGACY").length,
    checkedIn: rows.filter(r => r.state === "CHECKED_IN").length, missingCheckout: rows.filter(r => r.state === "MISSING_CHECK_OUT").length,
    reviewRequired: rows.filter(r => r.state === "REVIEW_REQUIRED").length, knownNetWorkRecords: completed.length,
    netWorkMinutes: completed.reduce((sum, r) => sum + r.netWorkMinutes, 0), overtimeCandidateRecords: completed.filter(r => r.overtimeCandidateMinutes > 0).length,
    overtimeCandidateMinutes: completed.reduce((sum, r) => sum + r.overtimeCandidateMinutes, 0) };
  if (!s || Object.keys(expected).some(k => !integer(s[k]) || s[k] !== expected[k]) || data.reviewRequired !== (completed.length !== rows.length) || data.payrollLocked !== (p.accountingStatus !== "UNPOSTED" || p.paymentStatus !== "PENDING")) return null;
  return data;
}
