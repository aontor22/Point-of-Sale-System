"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");
const { createResponse, createNext } = require("../helpers/httpMocks");

const load = (options = {}) => {
  const calls = [];
  const employee = {
    findFirst: async ({ where }) => {
      calls.push(["find", where]);
      return where.companyId === "a" && where.id === "emp" ? { id: "emp", companyId: "a", shiftId: "old", photo: null } : null;
    },
    create: async (args) => { calls.push(["create", args]); return args.data; },
    update: async (args) => { calls.push(["update", args]); return args.data; },
    findMany: async (args) => { calls.push(["list", args]); return []; },
    count: async () => 0,
  };
  const tx = {
    employee,
    $queryRawUnsafe: async (sql, companyId, shiftId) => {
      calls.push(["lock", sql, companyId, shiftId]);
      return companyId === "a" && shiftId === "active" ? [{ id: shiftId }] : [];
    },
  };
  const prisma = {
    employee,
    $transaction: async (callback) => { calls.push(["transaction"]); return callback(tx); },
    shift: { deleteMany: async (args) => {
      calls.push(["delete", args]);
      if (options.assigned) throw Object.assign(new Error("FK"), { code: "P2003" });
      return { count: options.missing ? 0 : 1 };
    } },
  };
  // Isolate storage in these controller tests; the existing Cloudinary suite
  // separately tests actual image upload, rollback and cleanup behavior.
  const imagePath = require.resolve("../../src/utils/cloudinaryEntityImage");
  const prior = require.cache[imagePath];
  require.cache[imagePath] = { id: imagePath, filename: imagePath, loaded: true, exports: {
    getUploadedFile: () => null,
    getBodyImageValue: () => undefined,
    persistWithManagedImage: async (args) => {
      calls.push(["image", args]);
      return args.persist({ image: args.existingImage ?? null, imageChanged: false });
    },
  } };
  let controller;
  try { controller = loadWithPrismaMock("src/modules/hrm/hrm.controller.js", prisma); }
  finally { if (prior) require.cache[imagePath] = prior; else delete require.cache[imagePath]; }
  const invoke = async (action, body = {}, id = "emp") => {
    const res = createResponse(), next = createNext();
    await controller[action]({ user: { companyId: "a", role: { permissions: [{ permission: { key: "hrm.employees.view" } }] } }, params: { id }, query: {}, body }, res, next);
    return { res, error: next.calls[0] };
  };
  return { calls, invoke };
};

test("employee create validates and assigns a same-company active shift within a transaction", async () => {
  const { calls, invoke } = load();
  const { res, error } = await invoke("createEmployee", { fullName: "QA", shiftId: "active" });
  assert.equal(error, undefined);
  assert.equal(res.statusCode, 201);
  assert.equal(res.body.data.employee.shiftId, "active");
  const lock = calls.find(c => c[0] === "lock");
  assert.match(lock[1], /"companyId" = \$1.*"status" = TRUE FOR SHARE/);
  assert.deepEqual(lock.slice(2), ["a", "active"]);
  assert.ok(calls.findIndex(c => c[0] === "lock") < calls.findIndex(c => c[0] === "create"));
  assert.equal(calls.find(c => c[0] === "create")[1].include.shift.select.lateGraceMinutes, true);
});

test("employee update assigns active shift and scopes the write to the authenticated company", async () => {
  const { calls, invoke } = load();
  const { res, error } = await invoke("updateEmployee", { shiftId: "active" });
  assert.equal(error, undefined);
  assert.equal(res.statusCode, 200);
  assert.deepEqual(calls.find(c => c[0] === "update")[1].where, { id: "emp", companyId: "a" });
  assert.equal(res.body.data.employee.shiftId, "active");
});

test("invalid, foreign, inactive and malformed shifts never write employee records", async () => {
  for (const action of ["createEmployee", "updateEmployee"]) {
    for (const shiftId of ["foreign", "inactive", "missing", {}, 12, "x".repeat(201)]) {
      const { calls, invoke } = load();
      const { error } = await invoke(action, { shiftId });
      assert.equal(error.statusCode, 400);
      assert.ok(!calls.some(c => ["create", "update"].includes(c[0])));
    }
  }
});

test("omitted shift preserves assignments and null or empty multipart values clear them", async () => {
  for (const body of [{ fullName: "Edited" }, { shiftId: null }, { shiftId: "" }]) {
    const { calls, invoke } = load();
    const { error } = await invoke("updateEmployee", body);
    assert.equal(error, undefined);
    const data = calls.find(c => c[0] === "update")[1].data;
    if (Object.hasOwn(body, "shiftId")) assert.equal(data.shiftId, null);
    else assert.ok(!Object.hasOwn(data, "shiftId"));
    assert.ok(!calls.some(c => c[0] === "transaction"));
  }
  const { calls, invoke } = load();
  const { error } = await invoke("createEmployee", { fullName: "Legacy" });
  assert.equal(error, undefined);
  assert.ok(!Object.hasOwn(calls.find(c => c[0] === "create")[1].data, "shiftId"));
});

test("foreign employee update returns not found before any shift or write", async () => {
  const { calls, invoke } = load();
  const { res } = await invoke("updateEmployee", { shiftId: "active" }, "foreign-emp");
  assert.equal(res.statusCode, 404);
  assert.deepEqual(calls.map(c => c[0]), ["find"]);
});

test("employee list includes selected shift metadata and keeps tenant scope", async () => {
  const { calls, invoke } = load();
  const { res, error } = await invoke("getEmployees");
  assert.equal(error, undefined);
  assert.equal(res.statusCode, 200);
  const args = calls.find(c => c[0] === "list")[1];
  assert.equal(args.where.companyId, "a");
  assert.equal(args.include.shift.select.name, true);
});

test("shift deletion is company-scoped and maps assigned shift conflicts to HTTP 409", async () => {
  for (const [options, status] of [[{}, 200], [{ assigned: true }, 409], [{ missing: true }, 404]]) {
    const { calls, invoke } = load(options);
    const { res, error } = await invoke("deleteShift", {}, "active");
    assert.equal(error, undefined);
    assert.equal(res.statusCode, status);
    assert.deepEqual(calls[0][1].where, { id: "active", companyId: "a" });
  }
});
