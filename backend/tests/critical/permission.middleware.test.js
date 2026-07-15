"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const {
  permission,
  anyPermission,
  hasPermission,
  getUserPermissionKeys,
} = require("../../src/middleware/permission.middleware");
const { createResponse, createNext } = require("../helpers/httpMocks");

const userWith = (...keys) => ({
  roleType: "USER",
  role: {
    permissions: keys.map((key) => ({ permission: { key } })),
  },
});

test("extracts nested role permission keys", () => {
  assert.deepEqual(getUserPermissionKeys(userWith("products.view", "sales.create")), [
    "products.view",
    "sales.create",
  ]);
});

test("allows an exact permission", () => {
  assert.equal(hasPermission(userWith("products.view"), "products.view"), true);
});

test("allows a module wildcard", () => {
  assert.equal(hasPermission(userWith("products.*"), "products.delete"), true);
});

test("allows module.manage to imply granular actions", () => {
  assert.equal(hasPermission(userWith("settings.manage"), "settings.update"), true);
  assert.equal(hasPermission(userWith("settings.manage"), "settings.view"), true);
});

test("does not allow a granular action to imply manage", () => {
  assert.equal(hasPermission(userWith("settings.update"), "settings.manage"), false);
});

test("SUPER_ADMIN bypasses granular permission checks", () => {
  assert.equal(hasPermission({ roleType: "SUPER_ADMIN" }, "superadmin.manage"), true);
});

test("permission middleware returns 401 without an authenticated user", () => {
  const req = {};
  const res = createResponse();
  const next = createNext();

  permission("products.view")(req, res, next);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.success, false);
  assert.equal(next.calls.length, 0);
});

test("permission middleware returns 403 for a missing permission", () => {
  const req = { user: userWith("products.view") };
  const res = createResponse();
  const next = createNext();

  permission("products.delete")(req, res, next);

  assert.equal(res.statusCode, 403);
  assert.equal(res.body.requiredPermission, "products.delete");
  assert.equal(next.calls.length, 0);
});

test("anyPermission allows a user when one permission matches", () => {
  const req = { user: userWith("sales.view") };
  const res = createResponse();
  const next = createNext();

  anyPermission(["products.view", "sales.view"])(req, res, next);

  assert.equal(next.calls.length, 1);
  assert.equal(next.calls[0], undefined);
  assert.deepEqual(req.requiredPermissions, ["products.view", "sales.view"]);
});
