"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");
const { createResponse, createNext } = require("../helpers/httpMocks");

const setup = ({ missing = false, invalidExistingWindow = false } = {}) => {
  const calls = [];
  const prisma = {
    $queryRawUnsafe: async (sql, ...params) => {
      calls.push({ sql, params });
      if (missing) return [];
      if (invalidExistingWindow && sql.startsWith("UPDATE")) return [];
      if (sql.startsWith("SELECT")) return [{ id: "shift" }];
      return [{ id: "shift", lateGraceMinutes: params.at(-1) ?? 45 }];
    },
  };
  // The tested shift operations do not perform media operations.
  const imagePath = require.resolve("../../src/utils/cloudinaryEntityImage");
  const previous = require.cache[imagePath];
  require.cache[imagePath] = { id: imagePath, filename: imagePath, loaded: true, exports: {} };
  let controller;
  try { controller = loadWithPrismaMock("src/modules/hrm/hrm.controller.js", prisma); }
  finally { if (previous) require.cache[imagePath] = previous; else delete require.cache[imagePath]; }
  const invoke = async (action, body) => {
    const res = createResponse(), next = createNext();
    await controller[action]({ body, params: { id: "shift" }, user: { id: "admin", companyId: "tenant" } }, res, next);
    return { res, error: next.calls[0] };
  };
  return { calls, invoke };
};

test("shift create defaults to 30 and inserts a parameterized company-scoped grace value", async () => {
  const { calls, invoke } = setup();
  const { res, error } = await invoke("createShift", { name: "Morning" });
  assert.equal(error, undefined);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.shift.lateGraceMinutes, 30);
  assert.equal(calls[0].params[1], "tenant");
  assert.equal(calls[0].params.at(-1), 30);
  assert.match(calls[0].sql, /"lateGraceMinutes"\) VALUES .*\$14\)/);
});

test("shift create and update accept zero, integer strings and upper boundary", async () => {
  for (const action of ["createShift", "updateShift"]) {
    for (const value of [0, "0", " 15 ", 30, 120]) {
      const { calls, invoke } = setup();
      const { res, error } = await invoke(action, { name: "Morning", lateGraceMinutes: value });
      assert.equal(error, undefined);
      assert.equal(res.statusCode, action === "createShift" ? 201 : 200);
      assert.equal(calls[0].params.at(-1), Number(value));
      assert.equal(res.body.data.shift.lateGraceMinutes, Number(value));
    }
  }
});

test("invalid grace values never reach the database", async () => {
  for (const action of ["createShift", "updateShift"]) {
    for (const value of [null, "", "  ", -1, 121, 1.5, "1.5", "1e2", "0x10", true, {}, [], Infinity, NaN]) {
      const { calls, invoke } = setup();
      const { error } = await invoke(action, { lateGraceMinutes: value });
      assert.equal(error.statusCode, 400);
      assert.equal(calls.length, 0);
    }
  }
});

test("omitted update grace preserves existing value and scopes the write to the company", async () => {
  const { calls, invoke } = setup();
  const { res, error } = await invoke("updateShift", { name: "Renamed" });
  assert.equal(error, undefined);
  assert.equal(res.body.data.shift.lateGraceMinutes, 45);
  assert.equal(calls[0].params.at(-1), null);
  assert.deepEqual(calls[0].params.slice(0, 2), ["shift", "tenant"]);
  assert.match(calls[0].sql, /"lateGraceMinutes"=COALESCE\(\$13,"lateGraceMinutes"\)/);
  assert.match(calls[0].sql, /WHERE "id"=\$1 AND "companyId"=\$2/);
});

test("missing or other-company shift update returns not found", async () => {
  const { invoke } = setup({ missing: true });
  const { res, error } = await invoke("updateShift", { lateGraceMinutes: 30 });
  assert.equal(error, undefined);
  assert.equal(res.statusCode, 404);
});


test("shift create sends default attendance windows in parameter order", async () => {
  const { calls, invoke } = setup();
  const { res, error } = await invoke("createShift", { name: "Morning" });
  assert.equal(error, undefined);
  assert.equal(res.statusCode, 201);
  assert.deepEqual(calls[0].params.slice(-5), [30, 120, 0, 120, 30]);
  assert.match(calls[0].sql, /"earlyCheckInMinutes", "maxLateCheckInMinutes", "earlyExitGraceMinutes", "maxLateCheckOutMinutes", "lateGraceMinutes"/);
});

test("shift create and update accept custom attendance windows and zero", async () => {
  for (const action of ["createShift", "updateShift"]) {
    const { calls, invoke } = setup();
    const { res, error } = await invoke(action, { name: "Morning", earlyCheckInMinutes: "0", maxLateCheckInMinutes: "60", earlyExitGraceMinutes: 5, maxLateCheckOutMinutes: 0, lateGraceMinutes: 30 });
    assert.equal(error, undefined);
    assert.equal(res.statusCode, action === "createShift" ? 201 : 200);
    assert.deepEqual(calls[0].params.slice(-5), [0, 60, 5, 0, 30]);
  }
});

test("invalid attendance window values never reach the database", async () => {
  const limits = { earlyCheckInMinutes: 120, maxLateCheckInMinutes: 720, earlyExitGraceMinutes: 120, maxLateCheckOutMinutes: 720 };
  for (const action of ["createShift", "updateShift"]) {
    for (const [field, max] of Object.entries(limits)) {
      for (const value of [-1, max + 1, 1.5, true, null, "", "1e2", [], {}]) {
        const { calls, invoke } = setup();
        const { error } = await invoke(action, { [field]: value });
        assert.equal(error.statusCode, 400, `${action} ${field} ${String(value)}`);
        assert.equal(calls.length, 0);
      }
    }
  }
});

test("maximum check-in delay cannot be shorter than grace", async () => {
  for (const [action, body] of [["createShift", { maxLateCheckInMinutes: 29 }], ["updateShift", { maxLateCheckInMinutes: 5, lateGraceMinutes: 30 }]]) {
    const { calls, invoke } = setup();
    const { error } = await invoke(action, body);
    assert.equal(error.statusCode, 400);
    assert.equal(calls.length, 0);
  }
});

test("partial shift update preserves omitted policy values and checks persisted grace atomically", async () => {
  const { calls, invoke } = setup();
  const { error } = await invoke("updateShift", { earlyExitGraceMinutes: 10 });
  assert.equal(error, undefined);
  assert.deepEqual(calls[0].params.slice(-5), [null, null, 10, null, null]);
  assert.match(calls[0].sql, /COALESCE\(\$10,"maxLateCheckInMinutes"\) >= COALESCE\(\$13,"lateGraceMinutes"\)/);
});

test("partial update conflicting with existing policy is rejected without an unscoped query", async () => {
  const { calls, invoke } = setup({ invalidExistingWindow: true });
  const { error } = await invoke("updateShift", { maxLateCheckInMinutes: 10 });
  assert.equal(error.statusCode, 400);
  assert.equal(calls.length, 2);
  assert.match(calls[1].sql, /WHERE "id"=\$1 AND "companyId"=\$2/);
  assert.deepEqual(calls[1].params, ["shift", "tenant"]);
});
