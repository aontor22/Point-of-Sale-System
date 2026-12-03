"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { createHash } = require("node:crypto");
const {
  moneyQuote, publicPayroll,
} = require("../../src/modules/hrm/payroll-overtime-application.service");
const {
  requestCorrection, reviewCorrection, applyCorrection, getCorrectionHistory,
} = require("../../src/modules/hrm/payroll-overtime-correction.service");
const { lockEditablePayroll } = require("../../src/modules/hrm/payroll-mutation-guard.service");

const asOf = new Date("2026-12-03T10:00:00.000Z");
const sourceBase = {
  basicSalary: "20000.00", allowances: "1000.00",
  deductions: "123.00", netSalary: "20877.00",
};
const targetBase = {
  id: "target-payroll", companyId: "tenant", employeeId: "employee",
  payrollMonth: "2026-12", basicSalary: "15000.00", allowances: "500.00",
  deductions: "100.00", netSalary: "15400.00",
  paymentStatus: "PENDING", accountingStatus: "UNPOSTED",
  accrualJournalId: null, paymentJournalId: null, accruedAt: null,
  accountingPaidAt: null, overtimeApplication: null,
  overtimeCorrectionTotal: "0.00", overtimeCorrectionCount: 0,
};
const canonical = value => Array.isArray(value) ? value.map(canonical)
  : value && typeof value === "object"
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])]))
    : value;
const digest = value => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");

function sourcePayroll(overrides = {}, options = {}) {
  const base = { ...sourceBase };
  const calculated = moneyQuote(base, options.minutes ?? 150, options.rate ?? "150.00");
  const quote = {
    version: 1, companyId: "tenant", payrollId: "source-payroll",
    employeeId: "employee", payrollMonth: "2026-11",
    ...calculated,
    evidence: {
      summary: { candidateMinutes: options.candidateMinutes ?? 240, approvedMinutes: options.minutes ?? 150 },
      records: [],
    },
  };
  const quoteToken = digest(quote);
  const overtimeApplication = {
    version: 1, quote, quoteToken,
    reason: "Initial reviewed overtime application",
    confirmBaseExcludesOvertime: true,
    appliedById: "initial-reviewer",
    appliedAt: "2026-12-01T10:00:00.000Z",
  };
  return {
    id: "source-payroll", companyId: "tenant", employeeId: "employee",
    payrollMonth: "2026-11",
    basicSalary: calculated.result.basicSalary,
    allowances: calculated.result.allowances,
    deductions: calculated.result.deductions,
    netSalary: calculated.result.netSalary,
    paymentStatus: "PENDING", accountingStatus: "UNPOSTED",
    accrualJournalId: null, paymentJournalId: null, accruedAt: null,
    accountingPaidAt: null, overtimeApplication,
    ...overrides,
  };
}

function fixture(options = {}) {
  const source = sourcePayroll(options.sourcePatch || {}, options.application || {});
  const target = options.target === null ? null : { ...targetBase, ...(options.target || {}) };
  const corrections = [];
  const events = [];
  const calls = [];
  const actors = {
    requester: { id: "requester", employeeId: null },
    reviewer: { id: "reviewer", employeeId: null },
    "employee-user": { id: "employee-user", employeeId: "employee" },
  };
  const tx = {
    $queryRawUnsafe: async (sql, ...params) => {
      calls.push(["raw", sql, params]);
      if (sql.includes('"PayrollOvertimeCorrection"')) {
        const row = corrections.find(item => item.id === params[0] && item.companyId === params[1]);
        return row ? [{ id: row.id }] : [];
      }
      if (sql.includes('ORDER BY "payrollMonth" ASC')) {
        if (options.noTarget || !target) return [];
        return [{ id: target.id, payrollMonth: target.payrollMonth }];
      }
      if (sql.includes('FROM "Payroll"')) {
        return source.id === params[0] && source.companyId === params[1] ? [{ id: source.id }] : [];
      }
      return [];
    },
    $executeRawUnsafe: async (sql, ...params) => {
      calls.push(["execute", sql, params]);
      if (options.targetUpdateCount === 0) return 0;
      if (!target || target.id !== params[0]) return 0;
      target.allowances = params[2];
      target.deductions = params[3];
      target.netSalary = params[4];
      target.overtimeCorrectionTotal = params[5];
      target.overtimeCorrectionCount = params[6];
      target.updatedAt = params[7];
      return 1;
    },
    payroll: {
      findFirst: async query => {
        calls.push(["payroll.findFirst", query]);
        if (query.where.id === source.id) return source;
        if (target && query.where.id === target.id) return target;
        return null;
      },
    },
    employee: {
      findFirst: async query => {
        calls.push(["employee.findFirst", query]);
        return query.where.id === "employee" && query.where.companyId === "tenant" ? { id: "employee" } : null;
      },
    },
    user: {
      findFirst: async query => {
        calls.push(["user.findFirst", query]);
        const actor = actors[query.where.id];
        if (!actor || query.where.companyId !== "tenant" || query.where.status !== "ACTIVE" ||
            query.where.authVersion !== (query.where.id === "reviewer" ? 2 : 1)) return null;
        return actor;
      },
    },
    payrollOvertimeCorrection: {
      findFirst: async query => {
        calls.push(["correction.findFirst", query]);
        if (query.where.id) return corrections.find(row => row.id === query.where.id && row.companyId === query.where.companyId) || null;
        if (query.where.status === "APPLIED") {
          return corrections.filter(row => row.sourcePayrollId === query.where.sourcePayrollId && row.status === "APPLIED")
            .sort((a,b) => b.sourceRevision - a.sourceRevision)[0] || null;
        }
        if (query.where.sourcePayrollId && query.orderBy && !query.where.status) {
          return corrections.filter(row => row.sourcePayrollId === query.where.sourcePayrollId)
            .sort((a,b) => b.sourceRevision - a.sourceRevision)[0] || null;
        }
        if (query.where.status?.in) {
          return corrections.find(row => row.sourcePayrollId === query.where.sourcePayrollId &&
            query.where.status.in.includes(row.status)) || null;
        }
        return null;
      },
      findMany: async query => corrections.filter(row => row.companyId === query.where.companyId &&
        (row.sourcePayrollId === source.id || row.targetPayrollId === source.id)).map(row => ({ ...row, events: events.filter(event => event.correctionId === row.id) })),
      create: async query => {
        const row = { id: `correction-${corrections.length + 1}`, ...query.data };
        corrections.push(row);
        return row;
      },
      update: async query => {
        const row = corrections.find(item => item.id === query.where.id);
        if (!row) throw new Error("Correction not found");
        Object.assign(row, query.data);
        return { ...row };
      },
    },
    payrollOvertimeCorrectionEvent: {
      create: async query => {
        const event = { id: `event-${events.length + 1}`, createdAt: asOf, ...query.data };
        events.push(event);
        return event;
      },
    },
  };
  const db = {
    $transaction: async (fn, config) => {
      calls.push(["transaction", config]);
      if (options.transactionError) throw options.transactionError;
      return fn(tx);
    },
  };
  return { db, tx, source, target, corrections, events, calls };
}

const requesterArgs = (f, body, overrides = {}) => ({
  companyId: "tenant", payrollId: "source-payroll", actorId: "requester",
  authVersion: 1, asOf, body, ...overrides,
});
const reviewerArgs = (f, correctionId, body, overrides = {}) => ({
  companyId: "tenant", correctionId, actorId: "reviewer",
  authVersion: 2, asOf, body, ...overrides,
});
const correctionBody = (minutes = 120, rate = "150.00", reason = "Verified attendance correction") => ({
  correctedApprovedMinutes: minutes, correctedHourlyRate: rate, reason,
});

test("request stores a tenant-scoped immutable correction without changing source payroll", async () => {
  const f = fixture();
  const before = { ...f.source };
  const result = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  assert.equal(result.created, true);
  assert.equal(result.correction.status, "REQUESTED");
  assert.equal(result.correction.sourceRevision, 1);
  assert.equal(result.correction.originalApprovedMinutes, 150);
  assert.equal(result.correction.correctedApprovedMinutes, 120);
  assert.equal(result.correction.originalOvertimeAmount, "375.00");
  assert.equal(result.correction.correctedOvertimeAmount, "300.00");
  assert.equal(result.correction.adjustmentAmount, "-75.00");
  assert.equal(f.source.allowances, before.allowances);
  assert.equal(f.source.netSalary, before.netSalary);
  assert.equal(f.source.overtimeApplication, before.overtimeApplication);
  assert.equal(f.events.length, 1);
  assert.equal(f.events[0].event, "REQUESTED");
  assert.ok(f.calls.some(call => call[0] === "transaction" && call[1].isolationLevel === "Serializable"));
});

test("request rejects invalid inputs, candidate overflow, unbalanced application and self-request", async () => {
  for (const body of [
    { ...correctionBody(), extra: true },
    correctionBody(-1),
    correctionBody(241),
    correctionBody(120, "0"),
    correctionBody(120, "1.001"),
    correctionBody(120, "150", "bad\nreason"),
    correctionBody(120, "150", "bad\u0085reason"),
    { correctedApprovedMinutes: 120, correctedHourlyRate: "150.00" },
  ]) {
    await assert.rejects(requestCorrection(fixture().db, requesterArgs(null, body)), { statusCode: 400 });
  }
  const noApp = fixture({ sourcePatch: { overtimeApplication: null } });
  await assert.rejects(requestCorrection(noApp.db, requesterArgs(noApp, correctionBody())), { statusCode: 409 });
  const self = fixture();
  await assert.rejects(requestCorrection(self.db, requesterArgs(self, correctionBody(), { actorId: "employee-user" })), { statusCode: 403 });
  const unbalanced = fixture({ sourcePatch: { netSalary: "21251.99" } });
  await assert.rejects(requestCorrection(unbalanced.db, requesterArgs(unbalanced, correctionBody())), { statusCode: 409 });
});

test("one open correction per source payroll is idempotent for the same requester and rejects a different request", async () => {
  const f = fixture();
  const first = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  const replay = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  assert.equal(first.created, true);
  assert.equal(replay.created, false);
  assert.equal(f.corrections.length, 1);
  await assert.rejects(requestCorrection(f.db, requesterArgs(f, correctionBody(90))), { statusCode: 409 });
});

test("request can be reviewed only by a different active company reviewer", async () => {
  const f = fixture();
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  await assert.rejects(reviewCorrection(f.db, reviewerArgs(f, request.correction.id, {
    decision: "APPROVE", reason: "Approved",
  }, { actorId: "requester", authVersion: 1 })), { statusCode: 403 });
  await assert.rejects(reviewCorrection(f.db, reviewerArgs(f, request.correction.id, {
    decision: "MAYBE", reason: "Approved",
  })), { statusCode: 400 });
  const reviewed = await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, {
    decision: "APPROVE", reason: "Verified independently",
  }));
  assert.equal(reviewed.correction.status, "APPROVED");
  assert.equal(reviewed.correction.reviewedById, "reviewer");
  assert.equal(f.events.at(-1).event, "APPROVED");
  const replay = await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, {
    decision: "APPROVE", reason: "Verified independently",
  }));
  assert.equal(replay.created, false);
  await assert.rejects(reviewCorrection(f.db, reviewerArgs(f, request.correction.id, {
    decision: "REJECT", reason: "Changed",
  })), { statusCode: 409 });
});

test("approved negative correction is applied as a deduction to the next unposted payroll", async () => {
  const f = fixture();
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody(120)));
  await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, { decision: "APPROVE", reason: "Confirmed" }));
  const applied = await applyCorrection(f.db, reviewerArgs(f, request.correction.id));
  assert.equal(applied.created, true);
  assert.equal(applied.targetPayroll.id, "target-payroll");
  assert.equal(applied.targetPayroll.payrollMonth, "2026-12");
  assert.equal(applied.targetPayroll.after.allowances, "425.00");
  assert.equal(applied.targetPayroll.after.deductions, "100.00");
  assert.equal(applied.targetPayroll.after.netSalary, "15325.00");
  assert.equal(applied.targetPayroll.after.overtimeCorrectionTotal, "-75.00");
  assert.equal(f.target.overtimeCorrectionCount, 1);
  assert.equal(f.source.allowances, "1375.00");
  assert.equal(f.source.netSalary, "21252.00");
  assert.equal(f.corrections[0].status, "APPLIED");
  assert.equal(f.corrections[0].targetPayrollId, "target-payroll");
  assert.deepEqual(f.events.map(event => event.event), ["REQUESTED", "APPROVED", "APPLIED"]);
});

test("approved positive correction is applied as an allowance to the next unposted payroll", async () => {
  const f = fixture();
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody(180)));
  assert.equal(request.correction.adjustmentAmount, "75.00");
  await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, { decision: "APPROVE", reason: "Confirmed" }));
  const applied = await applyCorrection(f.db, reviewerArgs(f, request.correction.id));
  assert.equal(applied.targetPayroll.after.allowances, "575.00");
  assert.equal(applied.targetPayroll.after.deductions, "100.00");
  assert.equal(applied.targetPayroll.after.netSalary, "15475.00");
  assert.equal(applied.targetPayroll.after.overtimeCorrectionTotal, "75.00");
});

test("approved correction safely waits when no later unposted payroll exists", async () => {
  const f = fixture({ noTarget: true });
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, { decision: "APPROVE", reason: "Confirmed" }));
  await assert.rejects(applyCorrection(f.db, reviewerArgs(f, request.correction.id)), { statusCode: 409 });
  assert.equal(f.corrections[0].status, "APPROVED");
  assert.equal(f.events.length, 2);
  assert.equal(f.source.netSalary, "21252.00");
});

test("target payroll update is conditional and rolls back on a lost race", async () => {
  const f = fixture({ targetUpdateCount: 0 });
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, { decision: "APPROVE", reason: "Confirmed" }));
  await assert.rejects(applyCorrection(f.db, reviewerArgs(f, request.correction.id)), { statusCode: 409 });
});

test("negative correction cannot reduce next payroll net salary below zero", async () => {
  const f = fixture({ target: { ...targetBase, netSalary: "10.00", basicSalary: "110.00", allowances: "0.00", deductions: "100.00" } });
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody(0)));
  await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, { decision: "APPROVE", reason: "Confirmed" }));
  await assert.rejects(applyCorrection(f.db, reviewerArgs(f, request.correction.id)), { statusCode: 409 });
  assert.equal(f.corrections[0].status, "APPROVED");
});

test("correction history is tenant-scoped and exposes source and received records without raw snapshots", async () => {
  const f = fixture();
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  const history = await getCorrectionHistory(f.db, {
    companyId: "tenant", payrollId: "source-payroll", asOf,
  });
  assert.equal(history.payroll.overtimeApplied, true);
  assert.equal(history.sourceCorrections.length, 1);
  assert.equal(history.sourceCorrections[0].id, request.correction.id);
  assert.equal("sourceQuoteToken" in history.sourceCorrections[0], false);
  assert.equal("targetPayrollBefore" in history.sourceCorrections[0], false);
});

test("correction application replay is read-only and requires the approving reviewer", async () => {
  const f = fixture();
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody()));
  await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, { decision: "APPROVE", reason: "Confirmed" }));
  await applyCorrection(f.db, reviewerArgs(f, request.correction.id));
  const replay = await applyCorrection(f.db, reviewerArgs(f, request.correction.id));
  assert.equal(replay.created, false);
  await assert.rejects(applyCorrection(f.db, reviewerArgs(f, request.correction.id, undefined, {
    actorId: "requester", authVersion: 1,
  })), { statusCode: 409 });
  assert.equal(f.target.overtimeCorrectionCount, 1);
});

test("zero monetary difference can be approved and recorded without changing another payroll", async () => {
  const f = fixture({ application: { minutes: 3000, rate: "0.01", candidateMinutes: 3100 } });
  const request = await requestCorrection(f.db, requesterArgs(f, correctionBody(3001, "0.01")));
  assert.equal(request.correction.adjustmentAmount, "0.00");
  await reviewCorrection(f.db, reviewerArgs(f, request.correction.id, { decision: "APPROVE", reason: "Time correction verified" }));
  const applied = await applyCorrection(f.db, reviewerArgs(f, request.correction.id));
  assert.equal(applied.correction.status, "APPLIED");
  assert.equal(applied.targetPayroll, null);
  assert.equal(f.target.overtimeCorrectionCount, 0);
});


test("a later correction can restore minutes after a prior correction set approved minutes to zero", async () => {
  const f = fixture();
  const first = await requestCorrection(f.db, requesterArgs(f, correctionBody(0)));
  await reviewCorrection(f.db, reviewerArgs(f, first.correction.id, { decision: "APPROVE", reason: "Remove all approved overtime" }));
  await applyCorrection(f.db, reviewerArgs(f, first.correction.id));
  const second = await requestCorrection(f.db, requesterArgs(f, correctionBody(60)));
  assert.equal(second.correction.sourceRevision, 2);
  assert.equal(second.correction.originalApprovedMinutes, 0);
  assert.equal(second.correction.originalOvertimeAmount, "0.00");
  assert.equal(second.correction.correctedApprovedMinutes, 60);
  assert.equal(second.correction.correctedOvertimeAmount, "150.00");
  assert.equal(second.correction.adjustmentAmount, "150.00");
});

test("public payroll exposes correction summary but not the private overtime application snapshot", () => {
  const row = sourcePayroll();
  const result = publicPayroll({ ...row, overtimeCorrectionTotal: "-75.00", overtimeCorrectionCount: 1 });
  assert.equal(result.overtimeApplied, true);
  assert.equal(result.overtimeCorrectionApplied, true);
  assert.equal(result.overtimeCorrectionTotal, "-75.00");
  assert.equal("overtimeApplication" in result, false);
});

test("applied correction target is protected by the ordinary payroll mutation guard", async () => {
  const calls = [];
  const tx = { $queryRawUnsafe: async (sql, ...params) => {
    calls.push([sql, params]);
    return [{ id: "target-payroll", hasOvertimeCorrection: true }];
  }};
  await assert.rejects(lockEditablePayroll(tx, "tenant", "target-payroll", "locked"), { statusCode: 409 });
  assert.match(calls[0][0], /PayrollOvertimeCorrection/);
});

test("migration, route permissions, API docs and backup include immutable correction history", () => {
  const root = path.resolve(__dirname, "../../");
  const read = name => fs.readFileSync(path.join(root, name), "utf8");
  const sql = read("prisma/migrations/20261202100000_add_payroll_overtime_corrections/migration.sql");
  assert.match(sql, /CREATE TABLE "PayrollOvertimeCorrection"/);
  assert.match(sql, /CREATE TABLE "PayrollOvertimeCorrectionEvent"/);
  assert.match(sql, /PayrollOvertimeCorrection_one_open_per_source_key/);
  assert.match(sql, /PayrollOvertimeCorrection_source_revision_key/);
  assert.match(sql, /sourceRevision/);
  assert.match(sql, /PayrollOvertimeCorrectionEvent_append_only/);
  assert.match(sql, /Overtime application on corrected payroll must match a valid saved quote/);
  assert.match(sql, /Payroll_protect_applied_overtime_corrections/);
  assert.match(sql, /ENABLE ROW LEVEL SECURITY/);
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /model PayrollOvertimeCorrection \{/);
  assert.match(schema, /overtimeCorrectionTotal Decimal/);
  const routes = read("src/modules/hrm/hrm.routes.js");
  assert.match(routes, /router\.post\("\/payroll\/:id\/overtime-corrections", auth, permission\("hrm.payroll.view"\), permission\("hrm.attendance.view"\), permission\("hrm.payroll.manage"\), permission\("hrm.attendance.manage"\)/);
  assert.match(routes, /overtime-corrections\/:correctionId\/review/);
  assert.match(routes, /overtime-corrections\/:correctionId\/apply/);
  const docs = require("../../src/docs/api.docs");
  assert.ok(docs.paths["/hrm/payroll/{id}/overtime-corrections"].post.responses["201"]);
  assert.ok(docs.paths["/hrm/payroll/overtime-corrections/{correctionId}/apply"].post);
  const backup = read("src/modules/backup/backup.controller.js");
  assert.match(backup, /prisma\.payrollOvertimeCorrection\.findMany/);
  assert.match(backup, /prisma\.payrollOvertimeCorrectionEvent\.findMany/);
});
