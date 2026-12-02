"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");

const { createResponse, createNext } = require("../helpers/httpMocks");
const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const makePrismaMock = () => ({
  company: {
    findMany: async () => [],
    findUnique: async () => null,
  },
  auditLog: {
    findMany: async () => [],
    create: async () => ({}),
  },
});

const loadController = (prismaMock = makePrismaMock()) =>
  loadWithPrismaMock("src/modules/backup/backup.controller.js", prismaMock);

const emptyBackupData = (companyId = "company-a") => ({
  company: { id: companyId, name: "Company A" },
  access: { users: [], roles: [] },
  settings: [],
  inventory: {
    stores: [],
    warehouses: [],
    categories: [],
    subCategories: [],
    brands: [],
    units: [],
    warranties: [],
    variants: [],
    products: [],
    productBatches: [],
  },
  people: { customers: [], billers: [], suppliers: [] },
  sales: [],
  purchases: { purchases: [], purchaseOrders: [], purchaseReturns: [] },
  stock: { stockMovements: [], stockAdjustments: [], stockTransfers: [] },
  finance: {
    expenseCategories: [],
    expenses: [],
    incomeCategories: [],
    incomes: [],
    bankAccounts: [],
    moneyTransfers: [],
  },
  hrm: {
    departments: [],
    positions: [],
    employees: [],
    attendance: [],
    payrollOvertimeCorrections: [],
    payrollOvertimeCorrectionEvents: [],
    shifts: [],
    leaveRequests: [],
    holidays: [],
    payroll: [],
  },
  promo: { coupons: [], giftCards: [], discounts: [] },
  communication: { notifications: [], messages: [] },
  account: { deleteAccountRequests: [] },
  auditLogs: [],
});

const emptyRecordCounts = () => ({
  users: 0,
  roles: 0,
  stores: 0,
  warehouses: 0,
  categories: 0,
  subCategories: 0,
  brands: 0,
  units: 0,
  warranties: 0,
  variants: 0,
  products: 0,
  productBatches: 0,
  customers: 0,
  billers: 0,
  suppliers: 0,
  sales: 0,
  purchases: 0,
  purchaseOrders: 0,
  purchaseReturns: 0,
  stockMovements: 0,
  stockAdjustments: 0,
  stockTransfers: 0,
  expenseCategories: 0,
  expenses: 0,
  incomeCategories: 0,
  incomes: 0,
  bankAccounts: 0,
  moneyTransfers: 0,
  departments: 0,
  positions: 0,
  employees: 0,
  attendance: 0,
  payrollOvertimeCorrections: 0,
  payrollOvertimeCorrectionEvents: 0,
  shifts: 0,
  leaveRequests: 0,
  holidays: 0,
  payroll: 0,
  coupons: 0,
  giftCards: 0,
  discounts: 0,
  notifications: 0,
  messages: 0,
  deleteAccountRequests: 0,
  settings: 0,
  auditLogs: 0,
});

const createBackupFile = ({
  companyId = "company-a",
  tamperChecksum = false,
  addPasswordField = false,
} = {}) => {
  const data = emptyBackupData(companyId);

  if (addPasswordField) {
    data.access.users.push({
      id: "user-1",
      companyId,
      passwordHash: "must-never-be-backed-up",
    });
  }

  const checksum = createHash("sha256").update(JSON.stringify(data)).digest("hex");
  const counts = emptyRecordCounts();

  if (addPasswordField) counts.users = 1;

  const backup = {
    format: "zensoft-pos-company-backup",
    version: 2,
    exportedAt: new Date().toISOString(),
    targetCompany: { id: companyId, name: "Company A" },
    integrity: {
      algorithm: "SHA-256",
      scope: "data",
      sha256: tamperChecksum ? "0".repeat(64) : checksum,
    },
    security: {
      userPasswordsExcluded: !addPasswordField,
      sensitiveSettingsRedacted: true,
    },
    recordCounts: counts,
    data,
  };

  const buffer = Buffer.from(JSON.stringify(backup), "utf8");
  return {
    buffer,
    originalname: "company-a-pos-backup.json",
    size: buffer.length,
  };
};

const callController = async (handler, req) => {
  const res = createResponse();
  const next = createNext();
  await handler(req, res, next);
  assert.equal(next.calls.length, 0, `Unexpected controller error: ${next.calls[0]?.message || "unknown"}`);
  return res;
};

test("normal user can list only their own company for backup", async () => {
  let receivedQuery;
  const prisma = makePrismaMock();
  prisma.company.findMany = async (query) => {
    receivedQuery = query;
    return [{ id: "company-a", name: "Company A", status: true }];
  };

  const { getBackupCompanies } = loadController(prisma);
  const res = await callController(getBackupCompanies, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    query: {},
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(receivedQuery.where, { id: "company-a" });
  assert.equal(res.body.data.canSelectCompany, false);
});

test("SUPER_ADMIN may list all companies for backup selection", async () => {
  let receivedQuery;
  const prisma = makePrismaMock();
  prisma.company.findMany = async (query) => {
    receivedQuery = query;
    return [];
  };

  const { getBackupCompanies } = loadController(prisma);
  const res = await callController(getBackupCompanies, {
    user: { id: "super-1", companyId: null, roleType: "SUPER_ADMIN" },
    query: {},
  });

  assert.equal(res.statusCode, 200);
  assert.deepEqual(receivedQuery.where, {});
  assert.equal(res.body.data.canSelectCompany, true);
});

test("normal user cannot export another company's backup", async () => {
  let databaseRead = false;
  const prisma = makePrismaMock();
  prisma.company.findUnique = async () => {
    databaseRead = true;
    return null;
  };

  const { exportCompanyBackup } = loadController(prisma);
  const res = await callController(exportCompanyBackup, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    query: { companyId: "company-b" },
  });

  assert.equal(res.statusCode, 403);
  assert.equal(databaseRead, false);
});

test("normal user cannot read another company's backup history", async () => {
  let databaseRead = false;
  const prisma = makePrismaMock();
  prisma.auditLog.findMany = async () => {
    databaseRead = true;
    return [];
  };

  const { getBackupHistory } = loadController(prisma);
  const res = await callController(getBackupHistory, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    query: { companyId: "company-b" },
  });

  assert.equal(res.statusCode, 403);
  assert.equal(databaseRead, false);
});

test("restore preview accepts an intact same-company Version 2 backup", async () => {
  const { previewBackupRestore } = loadController();
  const res = await callController(previewBackupRestore, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    file: createBackupFile(),
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.canRestore, true);
  assert.equal(res.body.data.integrity.status, "valid");
  assert.deepEqual(res.body.data.warnings, []);
});


test("restore preview remains compatible with older version 2 backups without overtime correction fields", async () => {
  const file = createBackupFile();
  const backup = JSON.parse(file.buffer.toString("utf8"));
  delete backup.data.hrm.payrollOvertimeCorrections;
  delete backup.data.hrm.payrollOvertimeCorrectionEvents;
  delete backup.recordCounts.payrollOvertimeCorrections;
  delete backup.recordCounts.payrollOvertimeCorrectionEvents;
  backup.integrity.sha256 = createHash("sha256").update(JSON.stringify(backup.data)).digest("hex");
  file.buffer = Buffer.from(JSON.stringify(backup), "utf8");
  file.size = file.buffer.length;

  const { previewBackupRestore } = loadController();
  const res = await callController(previewBackupRestore, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    file,
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.canRestore, true);
  assert.deepEqual(res.body.data.warnings, []);
});

test("restore preview rejects another company's backup", async () => {
  const { previewBackupRestore } = loadController();
  const res = await callController(previewBackupRestore, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    file: createBackupFile({ companyId: "company-b" }),
  });

  assert.equal(res.statusCode, 200);
  assert.equal(res.body.data.canRestore, false);
  assert.ok(res.body.data.warnings.includes("This backup belongs to a different company"));
});

test("restore preview rejects a modified checksum", async () => {
  const { previewBackupRestore } = loadController();
  const res = await callController(previewBackupRestore, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    file: createBackupFile({ tamperChecksum: true }),
  });

  assert.equal(res.body.data.canRestore, false);
  assert.equal(res.body.data.integrity.status, "invalid");
});

test("restore preview rejects unexpected password fields", async () => {
  const { previewBackupRestore } = loadController();
  const res = await callController(previewBackupRestore, {
    user: { id: "user-a", companyId: "company-a", roleType: "USER" },
    file: createBackupFile({ addPasswordField: true }),
  });

  assert.equal(res.body.data.canRestore, false);
  assert.equal(res.body.data.security.passwordFieldsFound, true);
  assert.ok(res.body.data.warnings.includes("Unexpected password fields were found in the backup"));
});
