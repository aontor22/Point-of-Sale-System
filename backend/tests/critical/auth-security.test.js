"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const path = require("node:path");
const Module = require("node:module");

const { createResponse, createNext } = require("../helpers/httpMocks");

const backendRoot = path.resolve(__dirname, "../..");
const prismaPath = path.resolve(backendRoot, "src/config/prisma.js");
const auditLogPath = path.resolve(backendRoot, "src/utils/auditLog.js");
const validatorPath = path.resolve(
  backendRoot,
  "src/validators/auth.validator.js"
);
const controllerPath = path.resolve(
  backendRoot,
  "src/modules/auth/auth.controller.js"
);

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const makeSchema = (type) => ({
  safeParse(input = {}) {
    const email = String(input.email || "").trim().toLowerCase();

    if (!emailPattern.test(email)) {
      return {
        success: false,
        error: {
          issues: [{ message: "Enter a valid email address" }],
        },
      };
    }

    if (type === "login") {
      const password = String(input.password || "");
      if (!password) {
        return {
          success: false,
          error: {
            issues: [{ message: "Password is required" }],
          },
        };
      }

      return {
        success: true,
        data: { email, password },
      };
    }

    return {
      success: true,
      data: { email },
    };
  },
});

const validatorMock = {
  loginSchema: makeSchema("login"),
  loginPreviewSchema: makeSchema("preview"),
  firstValidationMessage: (error) =>
    error?.issues?.[0]?.message || "Invalid request",
};

const bcryptMock = {
  hashSync: () => "dummy-password-hash",
  compare: async (password, storedPassword) =>
    String(password) === String(storedPassword),
};

const jwtMock = {
  sign: () => "test-token",
};

const loadAuthController = (prismaMock) => {
  delete require.cache[controllerPath];
  delete require.cache[auditLogPath];

  require.cache[prismaPath] = {
    id: prismaPath,
    filename: prismaPath,
    loaded: true,
    exports: prismaMock,
    children: [],
    paths: [],
  };

  require.cache[validatorPath] = {
    id: validatorPath,
    filename: validatorPath,
    loaded: true,
    exports: validatorMock,
    children: [],
    paths: [],
  };

  const originalLoad = Module._load;
  Module._load = function loadMocked(request, parent, isMain) {
    if (request === "bcryptjs") return bcryptMock;
    if (request === "jsonwebtoken") return jwtMock;
    return originalLoad.call(this, request, parent, isMain);
  };

  try {
    return require(controllerPath);
  } finally {
    Module._load = originalLoad;
  }
};

const makePrismaMock = () => ({
  user: {
    findUnique: async () => null,
    update: async () => null,
  },
  appSetting: {
    findMany: async () => [],
  },
  auditLog: {
    findMany: async () => [],
    create: async () => ({}),
  },
});

const callController = async (handler, req) => {
  const res = createResponse();
  const next = createNext();

  await handler(req, res, next);

  assert.equal(
    next.calls.length,
    0,
    `Unexpected controller error: ${next.calls[0]?.message || "unknown"}`
  );

  return res;
};

const makeUser = (overrides = {}) => ({
  id: "user-a",
  companyId: "company-a",
  fullName: "User A",
  email: "user@example.com",
  password: "correct-password",
  roleId: "role-a",
  roleType: "USER",
  status: "ACTIVE",
  lastLoginAt: null,
  company: {
    id: "company-a",
    name: "Company A",
    status: true,
  },
  role: {
    id: "role-a",
    name: "User",
    slug: "user",
    permissions: [],
  },
  department: null,
  ...overrides,
});

test("login rejects invalid email input before querying the database", async () => {
  let databaseRead = false;
  const prisma = makePrismaMock();
  prisma.user.findUnique = async () => {
    databaseRead = true;
    return null;
  };

  const { login } = loadAuthController(prisma);
  const res = await callController(login, {
    body: {
      email: "not-an-email",
      password: "password",
    },
  });

  assert.equal(res.statusCode, 400);
  assert.equal(databaseRead, false);
  assert.match(res.body.message, /valid email/i);
});

test("login preview exposes only name and avatar", async () => {
  let receivedSelect;
  const prisma = makePrismaMock();
  prisma.user.findUnique = async (query) => {
    receivedSelect = query.select;
    return {
      id: "private-id",
      fullName: "Preview User",
      email: "private@example.com",
      avatar: "/uploads/avatar.png",
      status: "ACTIVE",
    };
  };

  const { loginPreview } = loadAuthController(prisma);
  const res = await callController(loginPreview, {
    query: {
      email: " Preview@Example.com ",
    },
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(receivedSelect, {
    fullName: true,
    avatar: true,
  });
  assert.deepEqual(res.body.data.user, {
    fullName: "Preview User",
    avatar: "/uploads/avatar.png",
  });
  assert.equal("id" in res.body.data.user, false);
  assert.equal("email" in res.body.data.user, false);
  assert.equal("status" in res.body.data.user, false);
});

test("an account is locked when recent failed attempts reach the configured maximum", async () => {
  const prisma = makePrismaMock();
  const user = makeUser();

  prisma.user.findUnique = async () => user;
  prisma.appSetting.findMany = async () => [
    { key: "maxloginattempts", value: "3" },
    { key: "loginlockoutminutes", value: "10" },
  ];
  prisma.auditLog.findMany = async () => [
    { createdAt: new Date(Date.now() - 30_000) },
    { createdAt: new Date(Date.now() - 60_000) },
    { createdAt: new Date(Date.now() - 90_000) },
  ];

  const { login } = loadAuthController(prisma);
  const res = await callController(login, {
    body: {
      email: user.email,
      password: "correct-password",
    },
  });

  assert.equal(res.statusCode, 429);
  assert.match(res.body.message, /too many failed login attempts/i);
  assert.ok(Number(res.headers["retry-after"]) > 0);
});

test("the threshold failed attempt immediately starts the lockout", async () => {
  const prisma = makePrismaMock();
  const user = makeUser();
  let auditPayload;

  prisma.user.findUnique = async () => user;
  prisma.appSetting.findMany = async () => [
    { key: "maxloginattempts", value: "3" },
    { key: "loginlockoutminutes", value: "15" },
  ];
  prisma.auditLog.findMany = async () => [
    { createdAt: new Date(Date.now() - 30_000) },
    { createdAt: new Date(Date.now() - 60_000) },
  ];
  prisma.auditLog.create = async ({ data }) => {
    auditPayload = data;
    return data;
  };

  const { login } = loadAuthController(prisma);
  const res = await callController(login, {
    method: "POST",
    originalUrl: "/api/auth/login",
    headers: {},
    body: {
      email: user.email,
      password: "wrong-password",
    },
  });

  assert.equal(res.statusCode, 429);
  assert.equal(auditPayload.action, "Login Failed");
  assert.equal(auditPayload.metadata.failedAttempt, 3);
  assert.equal(auditPayload.metadata.maxLoginAttempts, 3);
});

test("inactive account status is not disclosed before password verification", async () => {
  const prisma = makePrismaMock();
  const user = makeUser({
    status: "INACTIVE",
  });

  prisma.user.findUnique = async () => user;
  prisma.auditLog.findMany = async () => [];
  prisma.auditLog.create = async () => ({});

  const { login } = loadAuthController(prisma);
  const res = await callController(login, {
    method: "POST",
    originalUrl: "/api/auth/login",
    headers: {},
    body: {
      email: user.email,
      password: "wrong-password",
    },
  });

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, "Invalid email or password");
});
