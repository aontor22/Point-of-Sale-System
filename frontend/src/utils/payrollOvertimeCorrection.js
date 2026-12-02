const MAX_CENTS = 999999999999n;
const MAX_RATE_CENTS = 999999999n;
const MAX_MINUTES = 128 * 720;
const id = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const iso = value => typeof value === "string" &&
  Number.isFinite(Date.parse(value)) && new Date(value).toISOString() === value;
const month = value => typeof value === "string" && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
const integer = (value, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  Number.isSafeInteger(value) && value >= min && value <= max;

function unsignedCents(value) {
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(value)) return null;
  const [whole, fraction = ""] = value.split(".");
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  return result <= MAX_CENTS ? result : null;
}
function signedCents(value) {
  if (typeof value !== "string" || !/^-?(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(value)) return null;
  const negative = value.startsWith("-");
  const parsed = unsignedCents(negative ? value.slice(1) : value);
  return parsed === null ? null : negative ? -parsed : parsed;
}
function money(value) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  if (absolute > MAX_CENTS) return null;
  return `${negative ? "-" : ""}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
}
export function validCorrectionReason(value) {
  return typeof value === "string" && !!value.trim() &&
    [...value.trim()].length <= 500 &&
    ![...value].some(character => {
      const code = character.charCodeAt(0);
      return code <= 31 || (code >= 127 && code <= 159);
    });
}
export function canonicalCorrectionRate(value) {
  const parsed = unsignedCents(value);
  if (parsed === null || parsed <= 0n || parsed > MAX_RATE_CENTS) return null;
  return money(parsed);
}
export function correctionOvertimeAmount(minutes, hourlyRate) {
  const rate = canonicalCorrectionRate(hourlyRate);
  if (rate === null || !integer(minutes, 0, MAX_MINUTES)) return null;
  const rateMinor = unsignedCents(rate);
  const result = (BigInt(minutes) * rateMinor + 30n) / 60n;
  return money(result);
}
export function correctionDifference(correctedAmount, originalAmount) {
  const corrected = unsignedCents(correctedAmount);
  const original = unsignedCents(originalAmount);
  return corrected === null || original === null ? null : money(corrected - original);
}
export function correctionRequestPayload(minutesValue, rateValue, reason, candidateMinutes, baseline) {
  if (!integer(candidateMinutes, 1, MAX_MINUTES) ||
      typeof minutesValue !== "string" || !/^(0|[1-9]\d{0,4})$/.test(minutesValue)) return null;
  const correctedApprovedMinutes = Number(minutesValue);
  const correctedHourlyRate = canonicalCorrectionRate(rateValue);
  if (!integer(correctedApprovedMinutes, 0, candidateMinutes) ||
      correctedHourlyRate === null || !validCorrectionReason(reason) ||
      !baseline || !integer(baseline.approvedMinutes, 0, candidateMinutes)) return null;
  const originalRate = canonicalCorrectionRate(baseline.hourlyRate);
  if (originalRate === null ||
      (correctedApprovedMinutes === baseline.approvedMinutes && correctedHourlyRate === originalRate)) return null;
  const correctedOvertimeAmount = correctionOvertimeAmount(correctedApprovedMinutes, correctedHourlyRate);
  if (correctedOvertimeAmount === null) return null;
  return {
    correctedApprovedMinutes,
    correctedHourlyRate,
    reason: reason.trim(),
  };
}

function validEvent(event, correction) {
  return !!event && id(event.id) && event.companyId === correction.companyId &&
    event.correctionId === correction.id &&
    ["REQUESTED", "APPROVED", "REJECTED", "APPLIED"].includes(event.event) &&
    id(event.actorId) && validCorrectionReason(event.reason) && iso(event.createdAt) &&
    !!event.metadata && typeof event.metadata === "object" && !Array.isArray(event.metadata);
}
export function validCorrectionRecord(correction, item, kind = "source") {
  if (!correction || !id(correction.id) || correction.companyId !== item.companyId ||
      correction.employeeId !== item.employeeId || !month(correction.sourcePayrollMonth) ||
      !id(correction.sourcePayrollId) || !integer(correction.sourceRevision, 1, 2147483647) ||
      !integer(correction.candidateMinutes, 1, MAX_MINUTES) ||
      !integer(correction.originalApprovedMinutes, 0, correction.candidateMinutes) ||
      !integer(correction.correctedApprovedMinutes, 0, correction.candidateMinutes) ||
      canonicalCorrectionRate(correction.originalHourlyRate) === null ||
      canonicalCorrectionRate(correction.correctedHourlyRate) === null ||
      unsignedCents(correction.originalOvertimeAmount) === null ||
      unsignedCents(correction.correctedOvertimeAmount) === null ||
      signedCents(correction.adjustmentAmount) === null ||
      signedCents(correction.adjustmentAmount) !==
        unsignedCents(correction.correctedOvertimeAmount) - unsignedCents(correction.originalOvertimeAmount) ||
      !validCorrectionReason(correction.reason) || !id(correction.requestedById) ||
      !iso(correction.requestedAt) ||
      !["REQUESTED", "APPROVED", "REJECTED", "APPLIED"].includes(correction.status) ||
      !Array.isArray(correction.events) || correction.events.length > 20 ||
      !correction.events.every(event => validEvent(event, correction))) return false;

  if (kind === "source") {
    if (correction.sourcePayrollId !== item.id || correction.sourcePayrollMonth !== item.payrollMonth) return false;
  } else if (correction.targetPayrollId !== item.id || correction.sourcePayrollMonth >= item.payrollMonth) return false;

  if (correction.targetPayrollId !== null && !id(correction.targetPayrollId)) return false;
  if (correction.status === "REQUESTED") {
    return correction.reviewedById === null && correction.reviewedAt === null &&
      correction.reviewReason === null && correction.appliedById === null &&
      correction.appliedAt === null && correction.targetPayrollId === null;
  }
  if (!id(correction.reviewedById) || !iso(correction.reviewedAt) ||
      !validCorrectionReason(correction.reviewReason)) return false;
  if (correction.status === "APPROVED" || correction.status === "REJECTED") {
    return correction.appliedById === null && correction.appliedAt === null &&
      correction.targetPayrollId === null;
  }
  if (!id(correction.appliedById) || !iso(correction.appliedAt)) return false;
  return signedCents(correction.adjustmentAmount) === 0n
    ? correction.targetPayrollId === null
    : correction.targetPayrollId !== null;
}
export function correctionHistory(data, item) {
  const payroll = data?.payroll;
  if (!payroll || payroll.id !== item.id || payroll.employeeId !== item.employeeId ||
      payroll.payrollMonth !== item.payrollMonth || typeof payroll.overtimeApplied !== "boolean" ||
      signedCents(payroll.overtimeCorrectionTotal) === null ||
      !integer(payroll.overtimeCorrectionCount, 0, 2147483647) ||
      !Array.isArray(data.sourceCorrections) || data.sourceCorrections.length > 100 ||
      !Array.isArray(data.receivedCorrections) || data.receivedCorrections.length > 100 ||
      data.receivedCorrections.length !== payroll.overtimeCorrectionCount ||
      !data.sourceCorrections.every(row => validCorrectionRecord(row, item, "source")) ||
      !data.receivedCorrections.every(row => validCorrectionRecord(row, item, "received"))) return null;
  const all = [...data.sourceCorrections, ...data.receivedCorrections];
  if (new Set(all.map(row => row.id)).size !== all.length) return null;
  const next = data.nextEligiblePayroll;
  if (next !== null && (!next || !id(next.id) || !month(next.payrollMonth) ||
      next.payrollMonth <= item.payrollMonth)) return null;
  return data;
}
export function correctionBaseline(history, application) {
  const rows = [...(history?.sourceCorrections || [])]
    .filter(row => row.status === "APPLIED")
    .sort((a, b) => a.sourceRevision - b.sourceRevision);
  const latest = rows.at(-1);
  const baseline = latest ? {
    approvedMinutes: latest.correctedApprovedMinutes,
    hourlyRate: latest.correctedHourlyRate,
    overtimeAmount: latest.correctedOvertimeAmount,
    candidateMinutes: latest.candidateMinutes,
  } : {
    approvedMinutes: application?.quote?.approvedMinutes,
    hourlyRate: application?.quote?.hourlyRate,
    overtimeAmount: application?.quote?.overtimeAmount,
    candidateMinutes: application?.quote?.evidence?.summary?.candidateMinutes,
  };
  if (!integer(baseline.approvedMinutes, 0, MAX_MINUTES) ||
      !integer(baseline.candidateMinutes, 1, MAX_MINUTES) ||
      baseline.approvedMinutes > baseline.candidateMinutes ||
      canonicalCorrectionRate(baseline.hourlyRate) === null ||
      unsignedCents(baseline.overtimeAmount) === null ||
      correctionOvertimeAmount(baseline.approvedMinutes, baseline.hourlyRate) !== baseline.overtimeAmount) return null;
  return baseline;
}
export function correctionReviewPayload(decision, reason, confirmed) {
  if (!["APPROVE", "REJECT"].includes(decision) ||
      !validCorrectionReason(reason) || confirmed !== true) return null;
  return { decision, reason: reason.trim() };
}
export function validCorrectionMutation(data, expectedStatus, actorId) {
  const correction = data?.correction;
  if (!data || typeof data.created !== "boolean" || !correction ||
      !id(correction.id) || correction.status !== expectedStatus) return false;
  if (expectedStatus === "REQUESTED") return correction.requestedById === actorId;
  if (expectedStatus === "APPROVED" || expectedStatus === "REJECTED") {
    return correction.reviewedById === actorId;
  }
  if (expectedStatus === "APPLIED") return correction.appliedById === actorId;
  return false;
}
export function validCorrectionApplication(data, actorId, adjustmentAmount) {
  if (!validCorrectionMutation(data, "APPLIED", actorId)) return false;
  const delta = signedCents(adjustmentAmount);
  if (delta === null) return false;
  if (delta === 0n) {
    return data.targetPayroll === null && data.correction.targetPayrollId === null;
  }
  // A replay is idempotent: the server confirms the already-applied correction
  // without returning a second before/after snapshot.
  if (!data.created) {
    return data.targetPayroll === null && id(data.correction.targetPayrollId);
  }
  const target = data.targetPayroll;
  if (!target || !id(target.id) || target.id !== data.correction.targetPayrollId ||
      !month(target.payrollMonth) || target.payrollMonth <= data.correction.sourcePayrollMonth) return false;
  for (const key of ["before", "after"]) {
    const row = target[key];
    if (!row || unsignedCents(row.allowances) === null ||
        unsignedCents(row.deductions) === null || unsignedCents(row.netSalary) === null ||
        signedCents(row.overtimeCorrectionTotal) === null ||
        !integer(row.overtimeCorrectionCount, 0, 2147483647)) return false;
  }
  const before = target.before;
  const after = target.after;
  return after.overtimeCorrectionCount === before.overtimeCorrectionCount + 1 &&
    signedCents(after.overtimeCorrectionTotal) - signedCents(before.overtimeCorrectionTotal) === delta &&
    unsignedCents(after.allowances) - unsignedCents(before.allowances) === delta &&
    unsignedCents(after.netSalary) - unsignedCents(before.netSalary) === delta &&
    unsignedCents(after.deductions) === unsignedCents(before.deductions);
}
