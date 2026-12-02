"use strict";

const { payrollMutation } = require("./payroll-mutation-guard.service");
const { moneyQuote, validateAppliedPayroll } = require("./payroll-overtime-application.service");

const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const MAX_CENTS = 999999999999n;
const MAX_RATE_CENTS = 999999999n;
const MAX_MINUTES = 128 * 720;

function cents(value, statusCode = 409) {
  const text = typeof value === "string" ? value : value?.toString();
  if (typeof text !== "string" || !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(text)) {
    fail(statusCode, "Invalid payroll monetary value");
  }
  const [whole, fraction = ""] = text.split(".");
  const result = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (result > MAX_CENTS) fail(statusCode, "Payroll monetary value exceeds supported precision");
  return result;
}

function signedCents(value, statusCode = 409) {
  const text = typeof value === "string" ? value : value?.toString();
  if (typeof text !== "string" || !/^-?(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(text)) {
    fail(statusCode, "Invalid overtime correction amount");
  }
  const negative = text.startsWith("-");
  const unsigned = negative ? text.slice(1) : text;
  const result = cents(unsigned, statusCode);
  return negative ? -result : result;
}

function amount(value) {
  const negative = value < 0n;
  const absolute = negative ? -value : value;
  if (absolute > MAX_CENTS) fail(409, "Overtime correction exceeds payroll precision");
  return `${negative ? "-" : ""}${absolute / 100n}.${String(absolute % 100n).padStart(2, "0")}`;
}

function rateCents(value, statusCode = 400) {
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(value)) {
    fail(statusCode, "Hourly rate must be a positive decimal string");
  }
  const result = cents(value, statusCode);
  if (result <= 0n || result > MAX_RATE_CENTS) fail(statusCode, "Hourly rate is outside the supported range");
  return result;
}

function validReason(value) {
  return typeof value === "string" && !!value.trim() && [...value.trim()].length <= 500 &&
    ![...value].some(character => {
      const code = character.charCodeAt(0);
      return code <= 31 || (code >= 127 && code <= 159);
    });
}

function checkArgs(args, needsActor = false) {
  if (!validId(args.companyId)) fail(403, "Company context required");
  if (args.payrollId !== undefined && !validId(args.payrollId)) fail(400, "Invalid payroll ID");
  if (args.correctionId !== undefined && !validId(args.correctionId)) fail(400, "Invalid correction ID");
  if (!(args.asOf instanceof Date) || !Number.isFinite(+args.asOf)) throw new Error("Server clock required");
  if (needsActor && (!validId(args.actorId) || !Number.isInteger(args.authVersion))) {
    fail(403, "Active reviewer required");
  }
}

function validateRequestBody(body) {
  const keys = ["correctedApprovedMinutes", "correctedHourlyRate", "reason"];
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== keys.length || keys.some(key => !Object.hasOwn(body, key))) {
    fail(400, "Invalid overtime correction fields");
  }
  if (!Number.isSafeInteger(body.correctedApprovedMinutes) ||
      body.correctedApprovedMinutes < 0 || body.correctedApprovedMinutes > MAX_MINUTES ||
      typeof body.correctedHourlyRate !== "string" || !validReason(body.reason)) {
    fail(400, "Corrected minutes, hourly rate and reason are required");
  }
  const correctedRate = amount(rateCents(body.correctedHourlyRate));
  return {
    correctedApprovedMinutes: body.correctedApprovedMinutes,
    correctedHourlyRate: correctedRate,
    reason: body.reason.trim(),
  };
}

function validateReviewBody(body) {
  const keys = ["decision", "reason"];
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).length !== keys.length || keys.some(key => !Object.hasOwn(body, key)) ||
      !["APPROVE", "REJECT"].includes(body.decision) || !validReason(body.reason)) {
    fail(400, "A valid approval/rejection decision and review reason are required");
  }
  return { decision: body.decision, reason: body.reason.trim() };
}

function publicCorrection(row) {
  if (!row) return row;
  const { sourceQuoteToken, targetPayrollBefore, targetPayrollAfter, ...safe } = row;
  return safe;
}

async function activeActor(tx, args, employeeId) {
  const actor = await tx.user.findFirst({
    where: { id: args.actorId, companyId: args.companyId, status: "ACTIVE", authVersion: args.authVersion },
    select: { id: true, employeeId: true },
  });
  if (!actor || actor.employeeId === employeeId) {
    fail(403, "An active reviewer other than the employee is required");
  }
  return actor;
}

async function lockPayroll(tx, payrollId, companyId) {
  const rows = await tx.$queryRawUnsafe(
    'SELECT "id" FROM "Payroll" WHERE "id"=$1 AND "companyId"=$2 FOR UPDATE',
    payrollId, companyId,
  );
  if (!rows.length) fail(404, "Payroll not found");
}

async function readSource(tx, args) {
  const payroll = await tx.payroll.findFirst({
    where: { id: args.payrollId, companyId: args.companyId },
    select: {
      id: true, companyId: true, employeeId: true, payrollMonth: true,
      basicSalary: true, allowances: true, deductions: true, netSalary: true,
      paymentStatus: true, accountingStatus: true, accrualJournalId: true,
      paymentJournalId: true, accruedAt: true, accountingPaidAt: true,
      paymentDate: true, paymentMethod: true, bankAccountId: true,
      overtimeApplication: true,
    },
  });
  if (!payroll) fail(404, "Payroll not found");
  const employee = await tx.employee.findFirst({
    where: { id: payroll.employeeId, companyId: args.companyId },
    select: { id: true },
  });
  if (!employee) fail(409, "Payroll employee requires company-scope review");
  const application = validateAppliedPayroll(payroll);
  if (!application) fail(409, "Only a payroll with a saved overtime application can be corrected");
  return { payroll, application };
}

async function currentBaseline(tx, args, application) {
  const latest = await tx.payrollOvertimeCorrection.findFirst({
    where: { companyId: args.companyId, sourcePayrollId: args.payrollId, status: "APPLIED" },
    orderBy: { sourceRevision: "desc" },
  });
  if (latest) {
    return {
      approvedMinutes: latest.correctedApprovedMinutes,
      hourlyRate: amount(cents(latest.correctedHourlyRate)),
      overtimeAmount: amount(cents(latest.correctedOvertimeAmount)),
    };
  }
  return {
    approvedMinutes: application.quote.approvedMinutes,
    hourlyRate: amount(cents(application.quote.hourlyRate)),
    overtimeAmount: amount(cents(application.quote.overtimeAmount)),
  };
}

function calculateCorrectedAmount(application, minutes, hourlyRate) {
  rateCents(hourlyRate);
  if (minutes === 0) return "0.00";
  return moneyQuote(application.quote.base, minutes, hourlyRate).overtimeAmount;
}

async function createEvent(tx, { companyId, correctionId, event, actorId, reason, metadata = {} }) {
  return tx.payrollOvertimeCorrectionEvent.create({
    data: { companyId, correctionId, event, actorId, reason, metadata },
  });
}

async function requestCorrection(db, args) {
  checkArgs(args, true);
  const input = validateRequestBody(args.body);
  return payrollMutation(db, async tx => {
    await lockPayroll(tx, args.payrollId, args.companyId);
    const { payroll, application } = await readSource(tx, args);
    const actor = await activeActor(tx, args, payroll.employeeId);
    const candidateMinutes = application.quote.evidence.summary.candidateMinutes;
    if (!Number.isSafeInteger(candidateMinutes) || candidateMinutes < 1 || candidateMinutes > MAX_MINUTES ||
        input.correctedApprovedMinutes > candidateMinutes) {
      fail(400, "Corrected approved minutes exceed validated attendance candidates");
    }

    const current = await currentBaseline(tx, args, application);
    if (current.approvedMinutes === input.correctedApprovedMinutes &&
        cents(current.hourlyRate) === cents(input.correctedHourlyRate)) {
      fail(400, "The requested correction does not change approved minutes or hourly rate");
    }

    const correctedOvertimeAmount = calculateCorrectedAmount(
      application, input.correctedApprovedMinutes, input.correctedHourlyRate,
    );
    const adjustmentAmount = amount(cents(correctedOvertimeAmount) - cents(current.overtimeAmount));

    const open = await tx.payrollOvertimeCorrection.findFirst({
      where: { companyId: args.companyId, sourcePayrollId: payroll.id, status: { in: ["REQUESTED", "APPROVED"] } },
    });
    if (open) {
      const sameRequest = open.requestedById === actor.id &&
        open.correctedApprovedMinutes === input.correctedApprovedMinutes &&
        amount(cents(open.correctedHourlyRate)) === input.correctedHourlyRate &&
        open.reason === input.reason;
      if (!sameRequest) fail(409, "An overtime correction is already awaiting review or application");
      return { correction: publicCorrection(open), created: false };
    }

    const previousRevision = await tx.payrollOvertimeCorrection.findFirst({
      where: { companyId: args.companyId, sourcePayrollId: payroll.id },
      orderBy: { sourceRevision: "desc" },
      select: { sourceRevision: true },
    });
    const sourceRevision = (previousRevision?.sourceRevision || 0) + 1;
    if (!Number.isSafeInteger(sourceRevision) || sourceRevision > 2147483647) {
      fail(409, "Overtime correction revision limit reached");
    }

    const correction = await tx.payrollOvertimeCorrection.create({
      data: {
        companyId: args.companyId,
        employeeId: payroll.employeeId,
        sourcePayrollId: payroll.id,
        sourcePayrollMonth: payroll.payrollMonth,
        sourceRevision,
        candidateMinutes,
        originalApprovedMinutes: current.approvedMinutes,
        correctedApprovedMinutes: input.correctedApprovedMinutes,
        originalHourlyRate: current.hourlyRate,
        correctedHourlyRate: input.correctedHourlyRate,
        originalOvertimeAmount: current.overtimeAmount,
        correctedOvertimeAmount,
        adjustmentAmount,
        sourceQuoteToken: application.quoteToken,
        reason: input.reason,
        status: "REQUESTED",
        requestedById: actor.id,
        requestedAt: args.asOf,
      },
    });
    await createEvent(tx, {
      companyId: args.companyId, correctionId: correction.id, event: "REQUESTED",
      actorId: actor.id, reason: input.reason,
      metadata: {
        sourcePayrollId: payroll.id, sourcePayrollMonth: payroll.payrollMonth,
        sourceRevision,
        sourcePayrollState: {
          paymentStatus: payroll.paymentStatus,
          accountingStatus: payroll.accountingStatus,
          hasAccrualJournal: payroll.accrualJournalId != null,
          hasPaymentJournal: payroll.paymentJournalId != null,
          accrued: payroll.accruedAt != null,
          paid: payroll.accountingPaidAt != null || payroll.paymentStatus === "PAID",
          hasPaymentDate: payroll.paymentDate != null,
          hasPaymentMethod: payroll.paymentMethod != null,
          hasBankAccount: payroll.bankAccountId != null,
        },
        originalApprovedMinutes: current.approvedMinutes,
        correctedApprovedMinutes: input.correctedApprovedMinutes,
        originalOvertimeAmount: current.overtimeAmount,
        correctedOvertimeAmount, adjustmentAmount,
      },
    });
    return { correction: publicCorrection(correction), created: true };
  });
}

async function getNextEligiblePayroll(tx, correction) {
  const rows = await tx.$queryRawUnsafe(
    `SELECT "id", "payrollMonth" FROM "Payroll"
     WHERE "companyId"=$1 AND "employeeId"=$2 AND "payrollMonth">$3
       AND "accountingStatus"='UNPOSTED' AND "paymentStatus"='PENDING'
       AND "accrualJournalId" IS NULL AND "paymentJournalId" IS NULL
       AND "accruedAt" IS NULL AND "accountingPaidAt" IS NULL
       AND "paymentDate" IS NULL AND "paymentMethod" IS NULL AND "bankAccountId" IS NULL
       AND "overtimeApplication" IS NULL
       AND ($4::numeric >= 0 OR ("allowances" >= -$4::numeric AND "netSalary" >= -$4::numeric))
     ORDER BY "payrollMonth" ASC, "createdAt" ASC
     LIMIT 1`,
    correction.companyId, correction.employeeId, correction.sourcePayrollMonth, correction.adjustmentAmount,
  );
  return rows[0] || null;
}

async function getCorrectionHistory(db, args) {
  checkArgs(args);
  return db.$transaction(async tx => {
    const payroll = await tx.payroll.findFirst({
      where: { id: args.payrollId, companyId: args.companyId },
      select: {
        id: true, employeeId: true, payrollMonth: true, overtimeApplication: true,
        overtimeCorrectionTotal: true, overtimeCorrectionCount: true,
      },
    });
    if (!payroll) fail(404, "Payroll not found");
    const rows = await tx.payrollOvertimeCorrection.findMany({
      where: { companyId: args.companyId, OR: [{ sourcePayrollId: payroll.id }, { targetPayrollId: payroll.id }] },
      include: { events: { orderBy: { createdAt: "asc" } } },
      orderBy: [{ requestedAt: "asc" }, { id: "asc" }],
    });
    let nextEligiblePayroll = null;
    const hasApprovedSourceCorrection = rows.some(row =>
      row.sourcePayrollId === payroll.id && row.status === "APPROVED" && signedCents(row.adjustmentAmount) !== 0n);
    if (hasApprovedSourceCorrection) {
      const sourceCorrection = rows.find(row => row.sourcePayrollId === payroll.id && row.status === "APPROVED");
      nextEligiblePayroll = await getNextEligiblePayroll(tx, sourceCorrection);
    }
    return {
      payroll: {
        id: payroll.id, employeeId: payroll.employeeId, payrollMonth: payroll.payrollMonth,
        overtimeApplied: payroll.overtimeApplication != null,
        overtimeCorrectionTotal: amount(signedCents(payroll.overtimeCorrectionTotal || "0")),
        overtimeCorrectionCount: payroll.overtimeCorrectionCount || 0,
      },
      sourceCorrections: rows.filter(row => row.sourcePayrollId === payroll.id).map(publicCorrection),
      receivedCorrections: rows.filter(row => row.targetPayrollId === payroll.id).map(publicCorrection),
      nextEligiblePayroll,
    };
  }, { isolationLevel: "RepeatableRead" });
}

async function reviewCorrection(db, args) {
  checkArgs(args, true);
  const input = validateReviewBody(args.body);
  return payrollMutation(db, async tx => {
    const locks = await tx.$queryRawUnsafe(
      'SELECT "id" FROM "PayrollOvertimeCorrection" WHERE "id"=$1 AND "companyId"=$2 FOR UPDATE',
      args.correctionId, args.companyId,
    );
    if (!locks.length) fail(404, "Overtime correction not found");
    const correction = await tx.payrollOvertimeCorrection.findFirst({
      where: { id: args.correctionId, companyId: args.companyId },
    });
    if (!correction) fail(404, "Overtime correction not found");
    const actor = await activeActor(tx, args, correction.employeeId);
    const targetStatus = input.decision === "APPROVE" ? "APPROVED" : "REJECTED";
    if (correction.status !== "REQUESTED") {
      if (correction.status === targetStatus && correction.reviewedById === actor.id &&
          correction.reviewReason === input.reason) {
        return { correction: publicCorrection(correction), created: false };
      }
      fail(409, "Overtime correction has already been reviewed");
    }
    if (correction.requestedById === actor.id) fail(403, "The requester cannot approve or reject their own correction");
    const updated = await tx.payrollOvertimeCorrection.update({
      where: { id: correction.id },
      data: {
        status: targetStatus, reviewedById: actor.id,
        reviewedAt: args.asOf, reviewReason: input.reason,
      },
    });
    await createEvent(tx, {
      companyId: args.companyId, correctionId: correction.id, event: targetStatus,
      actorId: actor.id, reason: input.reason,
      metadata: { requestedById: correction.requestedById, decision: input.decision },
    });
    return { correction: publicCorrection(updated), created: true };
  });
}

async function readTargetPayroll(tx, correction) {
  const locks = await tx.$queryRawUnsafe(
    `SELECT "id" FROM "Payroll"
     WHERE "companyId"=$1 AND "employeeId"=$2 AND "payrollMonth">$3
       AND "accountingStatus"='UNPOSTED' AND "paymentStatus"='PENDING'
       AND "accrualJournalId" IS NULL AND "paymentJournalId" IS NULL
       AND "accruedAt" IS NULL AND "accountingPaidAt" IS NULL
       AND "paymentDate" IS NULL AND "paymentMethod" IS NULL AND "bankAccountId" IS NULL
       AND "overtimeApplication" IS NULL
       AND ($4::numeric >= 0 OR ("allowances" >= -$4::numeric AND "netSalary" >= -$4::numeric))
     ORDER BY "payrollMonth" ASC, "createdAt" ASC
     LIMIT 1 FOR UPDATE`,
    correction.companyId, correction.employeeId, correction.sourcePayrollMonth, correction.adjustmentAmount,
  );
  if (!locks.length) fail(409, "No later unposted payroll exists yet; the approved correction is safely waiting");
  const payroll = await tx.payroll.findFirst({
    where: { id: locks[0].id, companyId: correction.companyId },
    select: {
      id: true, companyId: true, employeeId: true, payrollMonth: true,
      basicSalary: true, allowances: true, deductions: true, netSalary: true,
      paymentStatus: true, accountingStatus: true, accrualJournalId: true,
      paymentJournalId: true, accruedAt: true, accountingPaidAt: true,
      paymentDate: true, paymentMethod: true, bankAccountId: true,
      overtimeApplication: true, overtimeCorrectionTotal: true, overtimeCorrectionCount: true,
    },
  });
  if (!payroll || payroll.employeeId !== correction.employeeId ||
      payroll.payrollMonth <= correction.sourcePayrollMonth ||
      payroll.accountingStatus !== "UNPOSTED" || payroll.paymentStatus !== "PENDING" ||
      payroll.accrualJournalId != null || payroll.paymentJournalId != null ||
      payroll.accruedAt != null || payroll.accountingPaidAt != null ||
      payroll.paymentDate != null || payroll.paymentMethod != null || payroll.bankAccountId != null ||
      payroll.overtimeApplication != null) {
    fail(409, "Next payroll changed while applying the correction; refresh and retry");
  }
  return payroll;
}

function targetSnapshots(payroll, delta) {
  const basic = cents(payroll.basicSalary);
  const oldAllowances = cents(payroll.allowances);
  const oldDeductions = cents(payroll.deductions);
  const oldNet = cents(payroll.netSalary);
  const oldTotal = signedCents(payroll.overtimeCorrectionTotal || "0");
  const oldCount = payroll.overtimeCorrectionCount || 0;
  if (!Number.isSafeInteger(oldCount) || oldCount < 0 || oldCount >= 2147483647 ||
      basic + oldAllowances !== oldNet + oldDeductions) {
    fail(409, "Target payroll totals require review before correction");
  }

  let newAllowances = oldAllowances;
  let newDeductions = oldDeductions;
  let newNet = oldNet;
  if (delta > 0n) {
    newAllowances += delta;
    newNet += delta;
  } else if (delta < 0n) {
    // A recovery is a negative overtime allowance, not a tax/withholding deduction.
    newAllowances += delta;
    newNet += delta;
  }
  const newTotal = oldTotal + delta;
  if (newNet < 0n || newAllowances < 0n || newDeductions < 0n ||
      newAllowances > MAX_CENTS || newDeductions > MAX_CENTS ||
      newNet > MAX_CENTS || newTotal > MAX_CENTS || newTotal < -MAX_CENTS ||
      basic + newAllowances !== newNet + newDeductions) {
    fail(409, "The next payroll cannot safely absorb this overtime correction");
  }

  const before = {
    allowances: amount(oldAllowances), deductions: amount(oldDeductions),
    netSalary: amount(oldNet), overtimeCorrectionTotal: amount(oldTotal),
    overtimeCorrectionCount: oldCount,
  };
  const after = {
    allowances: amount(newAllowances), deductions: amount(newDeductions),
    netSalary: amount(newNet), overtimeCorrectionTotal: amount(newTotal),
    overtimeCorrectionCount: oldCount + 1,
  };
  return { before, after };
}

async function applyCorrection(db, args) {
  checkArgs(args, true);
  return payrollMutation(db, async tx => {
    const locks = await tx.$queryRawUnsafe(
      'SELECT "id" FROM "PayrollOvertimeCorrection" WHERE "id"=$1 AND "companyId"=$2 FOR UPDATE',
      args.correctionId, args.companyId,
    );
    if (!locks.length) fail(404, "Overtime correction not found");
    const correction = await tx.payrollOvertimeCorrection.findFirst({
      where: { id: args.correctionId, companyId: args.companyId },
    });
    if (!correction) fail(404, "Overtime correction not found");
    const actor = await activeActor(tx, args, correction.employeeId);

    if (correction.status === "APPLIED") {
      if (correction.appliedById !== actor.id) fail(409, "Correction has already been applied by another reviewer");
      return { correction: publicCorrection(correction), targetPayroll: null, created: false };
    }
    if (correction.status !== "APPROVED") fail(409, "Only an approved overtime correction can be applied");
    if (correction.reviewedById !== actor.id) fail(403, "The reviewer who approved this correction must apply it");
    const delta = signedCents(correction.adjustmentAmount);

    if (delta === 0n) {
      const updated = await tx.payrollOvertimeCorrection.update({
        where: { id: correction.id },
        data: { status: "APPLIED", appliedById: actor.id, appliedAt: args.asOf },
      });
      await createEvent(tx, {
        companyId: args.companyId, correctionId: correction.id, event: "APPLIED",
        actorId: actor.id, reason: "Approved correction has no monetary difference",
        metadata: { targetPayrollId: null, adjustmentAmount: "0.00" },
      });
      return { correction: publicCorrection(updated), targetPayroll: null, created: true };
    }

    const target = await readTargetPayroll(tx, correction);
    const snapshots = targetSnapshots(target, delta);
    const updatedCorrection = await tx.payrollOvertimeCorrection.update({
      where: { id: correction.id },
      data: {
        status: "APPLIED", targetPayrollId: target.id,
        appliedById: actor.id, appliedAt: args.asOf,
        targetPayrollBefore: snapshots.before, targetPayrollAfter: snapshots.after,
      },
    });
    const changed = await tx.$executeRawUnsafe(
      `UPDATE "Payroll"
       SET "allowances"=$3::numeric, "deductions"=$4::numeric, "netSalary"=$5::numeric,
           "overtimeCorrectionTotal"=$6::numeric, "overtimeCorrectionCount"=$7, "updatedAt"=$8
       WHERE "id"=$1 AND "companyId"=$2 AND "employeeId"=$9
         AND "accountingStatus"='UNPOSTED' AND "paymentStatus"='PENDING'
         AND "accrualJournalId" IS NULL AND "paymentJournalId" IS NULL
         AND "accruedAt" IS NULL AND "accountingPaidAt" IS NULL
         AND "paymentDate" IS NULL AND "paymentMethod" IS NULL AND "bankAccountId" IS NULL
         AND "overtimeApplication" IS NULL`,
      target.id, args.companyId, snapshots.after.allowances, snapshots.after.deductions,
      snapshots.after.netSalary, snapshots.after.overtimeCorrectionTotal,
      snapshots.after.overtimeCorrectionCount, args.asOf, correction.employeeId,
    );
    if (changed !== 1) fail(409, "Target payroll changed during correction; transaction rolled back");
    await createEvent(tx, {
      companyId: args.companyId, correctionId: correction.id, event: "APPLIED",
      actorId: actor.id, reason: "Approved overtime correction applied to the next unposted payroll",
      metadata: {
        sourcePayrollId: correction.sourcePayrollId, targetPayrollId: target.id,
        targetPayrollMonth: target.payrollMonth, adjustmentAmount: correction.adjustmentAmount,
      },
    });
    return {
      correction: publicCorrection(updatedCorrection),
      targetPayroll: {
        id: target.id, payrollMonth: target.payrollMonth,
        before: snapshots.before, after: snapshots.after,
      },
      created: true,
    };
  });
}

function handler(operation, { status = 200, createdStatus = 200 } = {}) {
  return async (req, res, next) => {
    try {
      res.setHeader("Cache-Control", "no-store");
      const data = await operation(require("../../config/prisma"), {
        companyId: req.user?.companyId,
        payrollId: req.params.id,
        correctionId: req.params.correctionId,
        actorId: req.user?.id,
        authVersion: req.user?.authVersion,
        asOf: new Date(),
        body: req.body,
      });
      return res.status(data.created ? createdStatus : status).json({ success: true, data });
    } catch (error) { next(error); }
  };
}

module.exports = {
  publicCorrection,
  requestCorrection,
  getCorrectionHistory,
  reviewCorrection,
  applyCorrection,
  getPayrollOvertimeCorrections: handler(getCorrectionHistory),
  requestPayrollOvertimeCorrection: handler(requestCorrection, { createdStatus: 201 }),
  reviewPayrollOvertimeCorrection: handler(reviewCorrection),
  applyPayrollOvertimeCorrection: handler(applyCorrection),
};
