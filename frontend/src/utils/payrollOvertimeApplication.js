// Financial values are stored in the platform base currency (BDT), not display FX.
const moneyKeys = ["basicSalary", "allowances", "deductions", "netSalary"];
const validId = v => typeof v === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(v);
const iso = v => typeof v === "string" && Number.isFinite(Date.parse(v)) && new Date(v).toISOString() === v;
const count = v => Number.isSafeInteger(v) && v >= 0;
const token = v => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
const max = 999999999999n;
function minor(v) {
  if (typeof v !== "string" || !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(v)) return null;
  const [whole, fraction = ""] = v.split(".");
  return BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
}
export function validHourlyRate(v) { const n = minor(v); return n !== null && n > 0n && n <= 999999999n; }
export function validApplicationReason(v) { return typeof v === "string" && !!v.trim() && [...v.trim()].length <= 500 && ![...v].some(ch => {
  const code = ch.charCodeAt(0);
  return code <= 31 || code === 127;
}); }
function monthRange(month) {
  if (typeof month !== "string" || !/^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(month) || month === "9999-12") return null;
  const start = `${month}-01T00:00:00.000Z`, end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  return {start, endExclusive:end.toISOString()};
}
function evidence(value, month, asOf) {
  const period = monthRange(month), rows = value?.records, s = value?.summary;
  if (!period || !Array.isArray(rows) || rows.length > 128 || !s || new Set(rows.map(r=>r?.attendanceId)).size !== rows.length) return false;
  const totals = {candidateMinutes:0, approvedMinutes:0, rejectedMinutes:0, pendingMinutes:0, approvedRecords:0, rejectedRecords:0, pendingRecords:0};
  const ids = new Set();
  for (const r of rows) {
    const day = `${r?.workDate}T00:00:00.000Z`;
    if (!validId(r?.attendanceId) || !iso(day) || day < period.start || day >= period.endExclusive || !count(r.candidateMinutes) || r.candidateMinutes < 1 || r.candidateMinutes > 720) return false;
    totals.candidateMinutes += r.candidateMinutes;
    if (r.decision === "PENDING_REVIEW") {
      if (r.approvedMinutes !== null || r.decisionId !== null || r.decidedAt !== null) return false;
      totals.pendingRecords++; totals.pendingMinutes += r.candidateMinutes;
    } else {
      if (!validId(r.decisionId) || ids.has(r.decisionId) || !iso(r.decidedAt) || (asOf && r.decidedAt > asOf) || !count(r.approvedMinutes) || r.approvedMinutes > r.candidateMinutes) return false;
      ids.add(r.decisionId);
      if (r.decision === "APPROVED" && r.approvedMinutes > 0) totals.approvedRecords++;
      else if (r.decision === "REJECTED" && r.approvedMinutes === 0) totals.rejectedRecords++;
      else return false;
      totals.approvedMinutes += r.approvedMinutes; totals.rejectedMinutes += r.candidateMinutes - r.approvedMinutes;
    }
  }
  return Object.keys(totals).every(k => count(s[k]) && s[k] === totals[k]);
}
export function overtimeMonth(data, item) {
  const p = data?.payroll, period = monthRange(item.payrollMonth);
  if (!period || data?.scope !== "RECORDED_PAYROLL_MONTH" || data.payable !== false || p?.id !== item.id || p.employeeId !== item.employeeId || p.payrollMonth !== item.payrollMonth || !iso(data.asOf) || data.period?.basis !== "UTC_STORED_DATE" || data.period.start !== period.start || data.period.endExclusive !== period.endExclusive || typeof data.reviewRequired !== "boolean" || data.payrollLocked !== (p.accountingStatus !== "UNPOSTED" || p.paymentStatus !== "PENDING") || !evidence(data,item.payrollMonth,data.asOf) || (data.summary.pendingRecords > 0 && !data.reviewRequired)) return null;
  return data;
}
const canonical = v => Array.isArray(v) ? v.map(canonical) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])) : v;
const same = (a,b) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
export function financialQuote(data, item, companyId, hourlyRate, summary) {
  const q = data?.quote;
  if (!token(data?.quoteToken) || q?.version !== 1 || !validId(companyId) || q.companyId !== companyId || q.payrollId !== item.id || q.employeeId !== item.employeeId || q.payrollMonth !== item.payrollMonth || !evidence(q.evidence,item.payrollMonth) || q.evidence.summary.pendingRecords !== 0 || q.approvedMinutes !== q.evidence.summary.approvedMinutes || q.approvedMinutes < 1 || !validHourlyRate(q.hourlyRate) || (hourlyRate !== undefined && (!validHourlyRate(hourlyRate) || minor(hourlyRate) !== minor(q.hourlyRate)))) return null;
  if (summary && !same(q.evidence,{summary:summary.summary,records:summary.records})) return null;
  const b = moneyKeys.map(k=>minor(q.base?.[k])), r = moneyKeys.map(k=>minor(q.result?.[k]));
  const added = minor(q.overtimeAmount);
  if ([...b,...r,added].some(n=>n === null || n > max) || added <= 0n || added !== (BigInt(q.approvedMinutes)*minor(q.hourlyRate)+30n)/60n || b[0]+b[1] !== b[2]+b[3] || r[0]!==b[0] || r[1]!==b[1]+added || r[2]!==b[2] || r[3]!==b[3]+added || r[0]+r[1]>max) return null;
  return data;
}
export function savedApplication(data,item,companyId) {
  const a = data?.application;
  if (!a || a.version !== 1 || !validId(a.appliedById) || !iso(a.appliedAt) || !validApplicationReason(a.reason) || a.confirmBaseExcludesOvertime !== true || !financialQuote(a,item,companyId) || !evidence(a.quote.evidence,item.payrollMonth,a.appliedAt)) return null;
  return a;
}
export function applicationPayload(quote, rate, reason, confirmed) {
  if (!quote || !token(quote.quoteToken) || !validHourlyRate(rate) || minor(quote.quote?.hourlyRate) !== minor(rate) || !validApplicationReason(reason) || confirmed !== true) return null;
  return {hourlyRate:quote.quote.hourlyRate,quoteToken:quote.quoteToken,reason:reason.trim(),confirmBaseExcludesOvertime:true};
}
export function mayQuote(summary, editable) {
  return editable === true && !!summary && !summary.payrollLocked && !summary.reviewRequired && summary.summary.pendingRecords === 0 && summary.summary.approvedMinutes > 0 && summary.asOf >= summary.period.endExclusive;
}
