"use strict";
const { payrollAttendancePreviewTx } = require("./payroll-attendance-preview.service");
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);

// Use one consistent read of the stored payroll, historical attendance and
// final decisions. This is a time-only summary, NOT a financial entitlement.
async function payrollOvertimeSummary(db, args) {
  if (!validId(args.companyId)) fail(403, "Company context required");
  if (!validId(args.payrollId)) fail(400, "Invalid payroll ID");
  if (!(args.asOf instanceof Date) || !Number.isFinite(+args.asOf)) throw new Error("Server clock required");
  return db.$transaction(tx => payrollOvertimeSummaryTx(tx, args), { isolationLevel: "RepeatableRead" });
}

async function payrollOvertimeSummaryTx(tx, args) {
    const preview = await payrollAttendancePreviewTx(tx, args);
    const ids = preview.records.map(row => row.attendanceId);
    const decisions = ids.length ? await tx.attendanceOvertimeDecision.findMany({
      where: { companyId: args.companyId, employeeId: preview.payroll.employeeId, attendanceId: { in: ids } },
      select: { id: true, attendanceId: true, candidateMinutes: true, approvedMinutes: true, decision: true, decidedAt: true },
      take: 129,
    }) : [];
    const byId = new Map(decisions.map(row => [row.attendanceId, row]));
    if (decisions.length > ids.length || byId.size !== decisions.length || decisions.some(row => !ids.includes(row.attendanceId))) {
      fail(409, "Overtime decisions require review");
    }
    const summary = { candidateMinutes: 0, approvedMinutes: 0, rejectedMinutes: 0, pendingMinutes: 0,
      approvedRecords: 0, rejectedRecords: 0, pendingRecords: 0 };
    const records = [];
    for (const row of preview.records) {
      const decision = byId.get(row.attendanceId);
      const candidate = row.overtimeCandidateMinutes;
      const eligible = row.state === "COMPLETED" && Number.isSafeInteger(candidate) && candidate > 0 && candidate <= 720;
      if (decision && (!eligible || decision.candidateMinutes !== candidate || !Number.isSafeInteger(decision.approvedMinutes) ||
        !["APPROVED", "REJECTED"].includes(decision.decision) || decision.approvedMinutes > candidate ||
        (decision.decision === "APPROVED" ? decision.approvedMinutes <= 0 : decision.approvedMinutes !== 0) ||
        !(decision.decidedAt instanceof Date) || !Number.isFinite(+decision.decidedAt) || +decision.decidedAt > +args.asOf)) {
        fail(409, "Overtime decision differs from validated attendance; review required");
      }
      if (!eligible) {
        if (row.state === "COMPLETED" && candidate !== 0) fail(409, "Overtime candidate requires review");
        continue;
      }
      summary.candidateMinutes += candidate;
      if (!decision) { summary.pendingMinutes += candidate; summary.pendingRecords++; }
      else if (decision.decision === "APPROVED") {
        summary.approvedMinutes += decision.approvedMinutes;
        summary.rejectedMinutes += candidate - decision.approvedMinutes;
        summary.approvedRecords++;
      } else { summary.rejectedMinutes += candidate; summary.rejectedRecords++; }
      records.push({ attendanceId: row.attendanceId, workDate: row.workDate, candidateMinutes: candidate,
        decision: decision?.decision || "PENDING_REVIEW", approvedMinutes: decision?.approvedMinutes ?? null,
        decisionId: decision?.id ?? null, decidedAt: decision?.decidedAt.toISOString() ?? null });
    }
    return { scope: "RECORDED_PAYROLL_MONTH", asOf: preview.asOf, payroll: preview.payroll, period: preview.period,
      payrollLocked: preview.payrollLocked, reviewRequired: preview.reviewRequired || summary.pendingRecords > 0,
      payable: false, summary, records };
}

async function getPayrollOvertimeSummary(req, res, next) {
  try {
    res.setHeader("Cache-Control", "no-store");
    const data = await payrollOvertimeSummary(require("../../config/prisma"), {
      companyId: req.user?.companyId, payrollId: req.params.id, asOf: new Date(),
    });
    return res.status(200).json({ success: true, data });
  } catch (error) { next(error); }
}
module.exports = { payrollOvertimeSummary, payrollOvertimeSummaryTx, getPayrollOvertimeSummary };
