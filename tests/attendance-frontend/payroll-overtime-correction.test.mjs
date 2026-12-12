import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  canonicalCorrectionRate,
  correctionBaseline,
  correctionDifference,
  correctionHistory,
  correctionOvertimeAmount,
  correctionRequestPayload,
  correctionReviewPayload,
  validCorrectionMutation,
  validCorrectionApplication,
  validCorrectionReason,
} from "../../frontend/src/utils/payrollOvertimeCorrection.js";

const item = { id: "source-payroll", companyId: "tenant", employeeId: "employee", payrollMonth: "2026-11" };
const requestedAt = "2026-12-03T10:00:00.000Z";
const reviewedAt = "2026-12-03T11:00:00.000Z";
const appliedAt = "2026-12-03T12:00:00.000Z";
const event = (id, correctionId, name, at, reason = "Verified by reviewer") => ({
  id, companyId: "tenant", correctionId, event: name, actorId: "reviewer", reason, metadata: {}, createdAt: at,
});
const correction = (patch = {}) => {
  const base = {
    id: "correction-1", companyId: "tenant", employeeId: "employee",
    sourcePayrollId: item.id, targetPayrollId: null, sourcePayrollMonth: item.payrollMonth,
    sourceRevision: 1, candidateMinutes: 240, originalApprovedMinutes: 150,
    correctedApprovedMinutes: 120, originalHourlyRate: "150.00", correctedHourlyRate: "150.00",
    originalOvertimeAmount: "375.00", correctedOvertimeAmount: "300.00",
    adjustmentAmount: "-75.00", reason: "Attendance record was corrected",
    status: "REQUESTED", requestedById: "requester", requestedAt,
    reviewedById: null, reviewedAt: null, reviewReason: null,
    appliedById: null, appliedAt: null, events: [],
  };
  const row = { ...base, ...patch };
  if (!Object.hasOwn(patch, "events")) row.events = [event("event-1", row.id, "REQUESTED", requestedAt, row.reason)];
  return row;
};
const history = (patch = {}) => ({
  payroll: {
    id: item.id, employeeId: item.employeeId, payrollMonth: item.payrollMonth,
    overtimeApplied: true, overtimeCorrectionTotal: "0.00", overtimeCorrectionCount: 0,
  },
  sourceCorrections: [], receivedCorrections: [], nextEligiblePayroll: null,
  ...patch,
});
const application = {
  quote: {
    approvedMinutes: 150, hourlyRate: "150.00", overtimeAmount: "375.00",
    evidence: { summary: { candidateMinutes: 240 } },
  },
};

test("rate, reason and amount use bounded decimal/minor-unit rules", () => {
  assert.equal(canonicalCorrectionRate("150"), "150.00");
  assert.equal(canonicalCorrectionRate("0.01"), "0.01");
  for (const value of ["", "0", "0.00", "-1", "1e2", "01", "1.001", "10000000.00"]) {
    assert.equal(canonicalCorrectionRate(value), null);
  }
  assert.equal(validCorrectionReason("Verified attendance correction"), true);
  for (const value of ["", " ", "bad\nreason", "bad\u0085reason", "x".repeat(501)]) {
    assert.equal(validCorrectionReason(value), false);
  }
  assert.equal(correctionOvertimeAmount(150, "150.00"), "375.00");
  assert.equal(correctionOvertimeAmount(0, "150.00"), "0.00");
  assert.equal(correctionOvertimeAmount(1, "0.30"), "0.01");
  assert.equal(correctionOvertimeAmount(1, "0.29"), "0.00");
  assert.equal(correctionOvertimeAmount(-1, "150.00"), null);
  assert.equal(correctionDifference("300.00", "375.00"), "-75.00");
  assert.equal(correctionDifference("450.00", "375.00"), "75.00");
});

test("request payload is exact, bounded, reasoned and must change the current baseline", () => {
  const baseline = { approvedMinutes: 150, hourlyRate: "150.00", overtimeAmount: "375.00" };
  assert.deepEqual(
    correctionRequestPayload("120", "150", "  verified  ", 240, baseline),
    { correctedApprovedMinutes: 120, correctedHourlyRate: "150.00", reason: "verified" },
  );
  for (const args of [
    ["150", "150", "verified", 240, baseline],
    ["241", "150", "verified", 240, baseline],
    ["-1", "150", "verified", 240, baseline],
    ["120", "0", "verified", 240, baseline],
    ["120", "150", " ", 240, baseline],
    ["120", "150", "verified", 240, null],
  ]) assert.equal(correctionRequestPayload(...args), null);
});

test("history validates company, employee, source and received payroll scope", () => {
  const row = correction();
  assert.ok(correctionHistory(history({ sourceCorrections: [row] }), item));
  assert.equal(correctionHistory(history({ payroll: { ...history().payroll, employeeId: "foreign" } }), item), null);
  assert.equal(correctionHistory(history({ sourceCorrections: [{ ...row, companyId: "foreign" }] }), item), null);
  assert.equal(correctionHistory(history({ sourceCorrections: [{ ...row, sourcePayrollId: "foreign" }] }), item), null);
  assert.equal(correctionHistory(history({ sourceCorrections: [{ ...row, adjustmentAmount: "1.00" }] }), item), null);
  const received = correction({
    id: "received-1", sourcePayrollId: "older-payroll", sourcePayrollMonth: "2026-10",
    targetPayrollId: item.id, status: "APPLIED",
    reviewedById: "reviewer", reviewedAt, reviewReason: "Approved",
    appliedById: "reviewer", appliedAt,
    events: [
      event("received-event-1", "received-1", "REQUESTED", requestedAt),
      event("received-event-2", "received-1", "APPROVED", reviewedAt),
      event("received-event-3", "received-1", "APPLIED", appliedAt),
    ],
  });
  assert.ok(correctionHistory(history({
    payroll: { ...history().payroll, overtimeCorrectionCount: 1 },
    sourceCorrections: [], receivedCorrections: [received],
  }), item));
  assert.equal(correctionHistory(history({ sourceCorrections: [row], receivedCorrections: [row] }), item), null);
});

test("received correction rows are read-only history and do not invent a source baseline", () => {
  const received = correction({
    id: "received-1", sourcePayrollId: "older-payroll", sourcePayrollMonth: "2026-10",
    targetPayrollId: "target-payroll", status: "APPLIED",
    reviewedById: "reviewer", reviewedAt, reviewReason: "Approved",
    appliedById: "reviewer", appliedAt,
    events: [
      event("r1", "received-1", "REQUESTED", requestedAt),
      event("r2", "received-1", "APPROVED", reviewedAt),
      event("r3", "received-1", "APPLIED", appliedAt),
    ],
  });
  const targetItem = { id: "target-payroll", companyId: "tenant", employeeId: "employee", payrollMonth: "2026-11" };
  const targetHistory = history({
    payroll: { ...history().payroll, id: "target-payroll", overtimeApplied: false, overtimeCorrectionCount: 1 },
    sourceCorrections: [], receivedCorrections: [received],
  });
  assert.ok(correctionHistory(targetHistory, targetItem));
  assert.equal(correctionBaseline(targetHistory, null), null);
});

test("baseline follows the latest applied correction rather than changing the original application", () => {
  const first = correction({
    status: "APPLIED", reviewedById: "reviewer", reviewedAt, reviewReason: "Approved",
    appliedById: "reviewer", appliedAt, targetPayrollId: "target-payroll",
    events: [
      event("e1", "correction-1", "REQUESTED", requestedAt),
      event("e2", "correction-1", "APPROVED", reviewedAt),
      event("e3", "correction-1", "APPLIED", appliedAt),
    ],
  });
  assert.deepEqual(correctionBaseline(history({ sourceCorrections: [first] }), application), {
    approvedMinutes: 120, hourlyRate: "150.00", overtimeAmount: "300.00", candidateMinutes: 240,
  });
  const second = correction({
    id: "correction-2", sourceRevision: 2, status: "APPLIED",
    originalApprovedMinutes: 120, correctedApprovedMinutes: 100,
    originalOvertimeAmount: "300.00", correctedOvertimeAmount: "250.00",
    adjustmentAmount: "-50.00", reviewedById: "reviewer", reviewedAt,
    reviewReason: "Approved", appliedById: "reviewer", appliedAt,
    targetPayrollId: "target-payroll-2",
    events: [
      event("e4", "correction-2", "REQUESTED", requestedAt),
      event("e5", "correction-2", "APPROVED", reviewedAt),
      event("e6", "correction-2", "APPLIED", appliedAt),
    ],
  });
  assert.equal(correctionBaseline(history({ sourceCorrections: [first, second] }), application).approvedMinutes, 100);
});

test("review requires a valid independent decision reason and explicit confirmation", () => {
  assert.deepEqual(correctionReviewPayload("APPROVE", "Reviewed", true), { decision: "APPROVE", reason: "Reviewed" });
  assert.deepEqual(correctionReviewPayload("REJECT", "Not supported", true), { decision: "REJECT", reason: "Not supported" });
  assert.equal(correctionReviewPayload("MAYBE", "Reviewed", true), null);
  assert.equal(correctionReviewPayload("APPROVE", " ", true), null);
  assert.equal(correctionReviewPayload("APPROVE", "Reviewed", false), null);
});

test("mutation and application responses must match the acting reviewer and exact state", () => {
  const approved = { created: true, correction: { id: "c1", status: "APPROVED", reviewedById: "reviewer" } };
  assert.equal(validCorrectionMutation(approved, "APPROVED", "reviewer"), true);
  assert.equal(validCorrectionMutation(approved, "APPROVED", "other"), false);
  const applied = {
    created: true,
    correction: { id: "c1", status: "APPLIED", appliedById: "reviewer", targetPayrollId: "target", sourcePayrollMonth: "2026-11" },
    targetPayroll: {
      id: "target", payrollMonth: "2026-12",
      before: { allowances: "500.00", deductions: "100.00", netSalary: "15400.00", overtimeCorrectionTotal: "0.00", overtimeCorrectionCount: 0 },
      after: { allowances: "425.00", deductions: "100.00", netSalary: "15325.00", overtimeCorrectionTotal: "-75.00", overtimeCorrectionCount: 1 },
    },
  };
  assert.equal(validCorrectionApplication(applied, "reviewer", "-75.00"), true);
  assert.equal(validCorrectionApplication(applied, "other", "-75.00"), false);
  assert.equal(validCorrectionApplication({ ...applied, targetPayroll: null }, "reviewer", "-75.00"), false);
  assert.equal(validCorrectionApplication({ ...applied, created: false, targetPayroll: null }, "reviewer", "-75.00"), true);
});

test("API service uses the exact backend routes and cookie-based API client", () => {
  const source = readFileSync(new URL("../../frontend/src/services/payrollOvertimeCorrectionService.js", import.meta.url), "utf8");
  assert.ok(source.includes("/overtime-corrections"));
  assert.ok(source.includes("/review"));
  assert.ok(source.includes("/apply"));
  assert.ok(source.includes("api.get("));
  assert.ok(source.includes("api.post("));
  assert.doesNotMatch(source, /localStorage|companyId|employeeId|fetch\(/);
});

test("dialog protects self-service, independent review, approving-reviewer application and auth changes", () => {
  const source = readFileSync(new URL("../../frontend/src/pages/hrm/PayrollOvertimeCorrectionDialog.jsx", import.meta.url), "utf8");
  for (const fragment of [
    "const canAct = canRead && !self",
    "openCorrection.requestedById !== user?.id",
    "openCorrection.reviewedById === user?.id",
    "zensoft:auth-changed",
    "active.current?.abort()",
    "showCloseButton={!isWriting}",
    "requestConfirmed",
    "reviewConfirmed",
    "applyConfirmed",
    "Original applied payroll history remains unchanged",
  ]) assert.ok(source.includes(fragment), fragment);
  assert.doesNotMatch(source, /setInterval|localStorage/);
});

test("Payroll exposes correction history only for rows with applied overtime or received corrections", () => {
  const source = readFileSync(new URL("../../frontend/src/pages/hrm/Payroll.jsx", import.meta.url), "utf8");
  assert.ok(source.includes("PayrollOvertimeCorrectionDialog"));
  assert.ok(source.includes("hasOvertimeHistory(row)"));
  assert.ok(source.includes("overtimeCorrectionCount > 0"));
  assert.ok(source.includes("Overtime corrections & history"));
  assert.ok(source.includes("refreshVersion={refreshVersion}"));
});
