"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const { loadWithPrismaMock } = require("../helpers/loadWithPrismaMock");

const projectRoot = path.resolve(__dirname, "../../..");
const read = (relativePath) =>
  fs.readFileSync(path.join(projectRoot, relativePath), "utf8");

const schemaSource = read("backend/prisma/schema.prisma");
const migrationSource = read(
  "backend/prisma/migrations/20260730120000_add_landed_cost_allocation/migration.sql"
);
const routeSource = read("backend/src/modules/purchase/purchase.routes.js");
const controllerSource = read(
  "backend/src/modules/purchase/landedCost.controller.js"
);
const serviceSource = read("backend/src/modules/purchase/landedCost.service.js");
const purchaseControllerSource = read(
  "backend/src/modules/purchase/purchase.controller.js"
);
const backupSource = read("backend/src/modules/backup/backup.controller.js");
const appSource = read("frontend/src/App.jsx");
const sidebarSource = read("frontend/src/data/SidebarData.js");
const permissionSource = read("frontend/src/utils/permissions.js");
const frontendServiceSource = read("frontend/src/services/landedCostService.js");
const frontendPageSource = read("frontend/src/pages/purchase/LandedCostAllocation.jsx");

const loadService = () =>
  loadWithPrismaMock("src/modules/purchase/landedCost.service.js", {});

const eligibleItems = [
  {
    id: "item-a",
    productId: "product-a",
    productBatchId: "batch-a",
    basisQuantity: 1,
    basisValue: 10,
  },
  {
    id: "item-b",
    productId: "product-b",
    productBatchId: "batch-b",
    basisQuantity: 1,
    basisValue: 20,
  },
  {
    id: "item-c",
    productId: "product-c",
    productBatchId: "batch-c",
    basisQuantity: 1,
    basisValue: 30,
  },
];

test("Prisma schema and migration define auditable landed-cost records", () => {
  assert.match(schemaSource, /enum LandedCostStatus[\s\S]*DRAFT[\s\S]*POSTED[\s\S]*CANCELLED/);
  assert.match(schemaSource, /enum LandedCostChargeType[\s\S]*FREIGHT[\s\S]*CUSTOMS[\s\S]*OTHER/);
  assert.match(schemaSource, /enum LandedCostAllocationMethod[\s\S]*BY_QUANTITY[\s\S]*BY_VALUE[\s\S]*MANUAL/);
  assert.match(schemaSource, /model LandedCost \{/);
  assert.match(schemaSource, /model LandedCostCharge \{/);
  assert.match(schemaSource, /model LandedCostAllocation \{/);
  assert.match(schemaSource, /expenseRecognized\s+Decimal/);
  assert.match(schemaSource, /@@unique\(\[companyId, createRequestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[companyId, postRequestId\]\)/);
  assert.match(schemaSource, /@@unique\(\[chargeId, purchaseItemId\]\)/);
  assert.match(migrationSource, /LandedCostCharge_positive_amount_check/);
  assert.match(migrationSource, /LandedCost_non_negative_amounts_check/);
  assert.match(migrationSource, /purchases\.landed-cost\.view/);
  assert.match(migrationSource, /purchases\.landed-cost\.manage/);
  assert.match(migrationSource, /purchases\.landed-cost\.post/);
});

test("routes separate view, draft-management and posting permissions", () => {
  assert.match(routeSource, /"\/landed-costs\/options"[\s\S]*"purchases\.landed-cost\.view"/);
  assert.match(routeSource, /router\.post\([\s\S]*"\/landed-costs"[\s\S]*"purchases\.landed-cost\.manage"/);
  assert.match(routeSource, /"\/landed-costs\/:id\/post"[\s\S]*"purchases\.landed-cost\.post"/);
  assert.match(routeSource, /"\/landed-costs\/:id\/cancel"[\s\S]*"purchases\.landed-cost\.manage"/);
  assert.match(controllerSource, /Idempotency-Key/);
  assert.match(controllerSource, /format must be xlsx or csv/i);
  assert.match(controllerSource, /Expense Recognized/);
});

test("quantity, value and manual allocation are deterministic and exact", () => {
  const service = loadService();
  const { calculateChargeAllocations } = service._private;

  const quantity = calculateChargeAllocations(eligibleItems, [
    {
      type: "FREIGHT",
      allocationMethod: "BY_QUANTITY",
      amount: 1,
      description: null,
      manualAllocations: [],
    },
  ])[0].allocations;
  assert.deepEqual(
    quantity.map((row) => row.allocatedAmount),
    [0.34, 0.33, 0.33]
  );
  assert.equal(
    quantity.reduce((sum, row) => sum + Math.round(row.allocatedAmount * 100), 0),
    100
  );

  const value = calculateChargeAllocations(eligibleItems, [
    {
      type: "CUSTOMS",
      allocationMethod: "BY_VALUE",
      amount: 6,
      description: null,
      manualAllocations: [],
    },
  ])[0].allocations;
  assert.deepEqual(
    value.map((row) => row.allocatedAmount),
    [1, 2, 3]
  );

  const manual = calculateChargeAllocations(eligibleItems, [
    {
      type: "HANDLING",
      allocationMethod: "MANUAL",
      amount: 3,
      description: null,
      manualAllocations: [
        { purchaseItemId: "item-a", amount: 0.5 },
        { purchaseItemId: "item-b", amount: 1 },
        { purchaseItemId: "item-c", amount: 1.5 },
      ],
    },
  ])[0].allocations;
  assert.deepEqual(
    manual.map((row) => row.allocatedAmount),
    [0.5, 1, 1.5]
  );

  assert.throws(
    () =>
      calculateChargeAllocations(eligibleItems, [
        {
          type: "HANDLING",
          allocationMethod: "MANUAL",
          amount: 3,
          description: null,
          manualAllocations: [{ purchaseItemId: "item-a", amount: 2 }],
        },
      ]),
    /must equal 3\.00/
  );
});

test("posting capitalizes only the available-stock share and expenses consumed stock", () => {
  const service = loadService();
  const { calculateBatchCapitalizationTargets, distributeCapitalizedCents } =
    service._private;

  const allocations = [
    {
      id: "allocation-a",
      purchaseItemId: "item-a",
      basisQuantity: 10,
      allocatedAmount: 100,
    },
  ];

  const halfRemaining = calculateBatchCapitalizationTargets(allocations, 5);
  assert.equal(halfRemaining.attributableQuantity, 5);
  assert.equal(halfRemaining.targetTotalCents, 5000);
  assert.equal(halfRemaining.rows[0].allocatedCents, 10000);
  assert.equal(halfRemaining.rows[0].targetCapitalizedCents, 5000);

  const distributed = distributeCapitalizedCents(halfRemaining.rows, 4998);
  assert.equal(distributed[0].allocatedCents, 4998);
  assert.equal(
    halfRemaining.rows[0].allocatedCents -
      halfRemaining.rows[0].targetCapitalizedCents,
    5000,
    "Consumed-stock share must be recognized as expense"
  );
  assert.equal(
    halfRemaining.rows[0].targetCapitalizedCents - distributed[0].allocatedCents,
    2,
    "Unit-cost rounding must be tracked separately"
  );

  const fullyConsumed = calculateBatchCapitalizationTargets(allocations, 0);
  assert.equal(fullyConsumed.targetTotalCents, 0);
});

test("posting is serializable, idempotent, accounting-backed and company scoped", () => {
  assert.match(serviceSource, /isolationLevel:\s*"Serializable"/);
  assert.match(serviceSource, /error\?\.code !== "P2034"/);
  assert.match(serviceSource, /postRequestId:\s*requestId/);
  assert.match(serviceSource, /Purchase item or return data changed after allocation/);
  assert.match(serviceSource, /calculateBatchCapitalizationTargets/);
  assert.match(serviceSource, /expenseRecognized/);
  assert.match(serviceSource, /reconciledTotal/);
  assert.match(serviceSource, /accounting\.assertPeriodOpen/);
  assert.match(serviceSource, /accounting\.postSourceEntryTx/);
  assert.match(serviceSource, /"INVENTORY"/);
  assert.match(serviceSource, /"OPERATING_EXPENSE"/);
  assert.match(serviceSource, /"ACCOUNTS_PAYABLE"/);
  assert.match(serviceSource, /action:\s*"LANDED_COST_POST"/);
  assert.match(serviceSource, /where:\s*\{ id: \{ in: batchIds \}, companyId \}/);
});

test("purchase receiving preserves weighted batch and product cost in both receive paths", () => {
  assert.match(purchaseControllerSource, /const weightedBatchCost/);
  assert.match(purchaseControllerSource, /const syncProductWeightedCost/);
  assert.equal(
    (purchaseControllerSource.match(/receivedBatchCost = existingBatch/g) || []).length,
    2
  );
  assert.equal(
    (purchaseControllerSource.match(/await syncProductWeightedCost\(tx/g) || []).length,
    2
  );
  assert.doesNotMatch(
    purchaseControllerSource,
    /quantity:\s*\{ increment: item\.quantity \},\s*costPrice:\s*item\.costPrice/
  );
});



test("posting writes balanced inventory, expense and payable accounting for partially consumed stock", async () => {
  const backendRoot = path.resolve(projectRoot, "backend");
  const accountingPath = path.join(
    backendRoot,
    "src/modules/finance/accounting.service.js"
  );
  const captured = { allocation: null, landedCost: null, journal: null };
  const accounts = [
    { id: "acc-inventory", systemKey: "INVENTORY", accountType: "ASSET", code: "1200", name: "Inventory" },
    { id: "acc-expense", systemKey: "OPERATING_EXPENSE", accountType: "EXPENSE", code: "5000", name: "Operating Expense" },
    { id: "acc-ap", systemKey: "ACCOUNTS_PAYABLE", accountType: "LIABILITY", code: "2100", name: "Accounts Payable" },
    { id: "acc-cash", systemKey: "CASH_ON_HAND", accountType: "ASSET", code: "1000", name: "Cash" },
    { id: "acc-bank", systemKey: "BANK", accountType: "ASSET", code: "1010", name: "Bank" },
  ];
  require.cache[accountingPath] = {
    id: accountingPath,
    filename: accountingPath,
    loaded: true,
    exports: {
      assertPeriodOpen: async () => {},
      ensureDefaultAccounts: async () => accounts,
      postSourceEntryTx: async (_tx, payload) => {
        captured.journal = payload;
        return { id: "journal-a" };
      },
    },
    children: [],
    paths: [],
  };

  const allocation = {
    id: "allocation-a",
    companyId: "company-a",
    landedCostId: "landed-a",
    chargeId: "charge-a",
    purchaseItemId: "item-a",
    productId: "product-a",
    productBatchId: "batch-a",
    basisQuantity: 10,
    basisValue: 100,
    allocatedAmount: 100,
    perUnitIncrement: 0,
    batchQuantityAtPost: null,
    previousBatchCost: null,
    newBatchCost: null,
    capitalizedAmount: 0,
    expenseRecognized: 0,
    roundingDifference: 0,
    charge: { id: "charge-a", type: "FREIGHT", allocationMethod: "BY_QUANTITY", amount: 100 },
    purchaseItem: null,
    product: { id: "product-a", name: "Product A", sku: "SKU-A", itemCode: null },
    productBatch: { id: "batch-a", batchNo: "BATCH-A", quantity: 5, costPrice: 10, status: true },
  };
  const purchaseItem = {
    id: "item-a",
    purchaseId: "purchase-a",
    productId: "product-a",
    productBatchId: "batch-a",
    quantity: 10,
    returnedQuantity: 0,
    costPrice: 10,
    subtotal: 100,
    product: { id: "product-a", name: "Product A", sku: "SKU-A", itemCode: null, costPrice: 10, price: 15 },
    productBatch: { id: "batch-a", companyId: "company-a", productId: "product-a", batchNo: "BATCH-A", quantity: 5, costPrice: 10, sellingPrice: 15, warehouseId: "warehouse-a", storeId: null, status: true, updatedAt: new Date("2026-07-30T00:00:00Z") },
  };
  const purchase = {
    id: "purchase-a",
    companyId: "company-a",
    referenceNo: "PUR-A",
    status: "RECEIVED",
    totalAmount: 100,
    originalTotalAmount: 100,
    netTotalAmount: 100,
    paidAmount: 100,
    dueAmount: 0,
    returnCreditTotal: 0,
    supplier: { id: "supplier-a", code: "SUP-A", name: "Supplier A", status: true },
    warehouse: { id: "warehouse-a", name: "Warehouse A", status: true },
    store: null,
    items: [purchaseItem],
  };
  const record = {
    id: "landed-a",
    companyId: "company-a",
    purchaseId: "purchase-a",
    referenceNo: "LC-A",
    status: "DRAFT",
    effectiveDate: new Date("2026-07-30T00:00:00Z"),
    vendorName: "Freight Vendor",
    notes: null,
    totalCost: 100,
    paidAmount: 0,
    dueAmount: 100,
    inventoryIncrease: 0,
    expenseRecognized: 0,
    roundingDifference: 0,
    paymentMethod: null,
    postRequestId: null,
    postRequestHash: null,
    purchase,
    createdBy: null,
    postedBy: null,
    cancelledBy: null,
    charges: [{ id: "charge-a", type: "FREIGHT", allocationMethod: "BY_QUANTITY", amount: 100, allocations: [allocation] }],
    allocations: [allocation],
  };

  let findFirstCount = 0;
  const tx = {
    landedCost: {
      findFirst: async ({ where }) => {
        if (where.postRequestId) return null;
        findFirstCount += 1;
        return record;
      },
      update: async ({ data }) => {
        captured.landedCost = data;
        Object.assign(record, data);
        return record;
      },
      findUnique: async () => record,
    },
    purchase: { findFirst: async () => purchase },
    productBatch: {
      findMany: async ({ where }) => {
        if (where.id?.in) {
          return [{ id: "batch-a", companyId: "company-a", productId: "product-a", batchNo: "BATCH-A", quantity: 5, costPrice: 10, status: true }];
        }
        return [{ quantity: 5, costPrice: 20 }];
      },
      update: async ({ data }) => ({ id: "batch-a", ...data }),
    },
    stockMovement: { findMany: async () => [] },
    landedCostAllocation: {
      update: async ({ data }) => {
        captured.allocation = data;
        Object.assign(allocation, data);
        return allocation;
      },
    },
    product: { update: async () => ({ id: "product-a" }) },
    auditLog: { create: async () => ({ id: "audit-a" }) },
  };
  const prisma = {
    ...tx,
    $transaction: async (work) => work(tx),
  };
  const service = loadWithPrismaMock(
    "src/modules/purchase/landedCost.service.js",
    prisma
  );
  const result = await service.postLandedCost({
    companyId: "company-a",
    userId: "user-a",
    id: "landed-a",
    payload: { requestId: "POST-REQUEST-0001" },
  });

  assert.equal(findFirstCount, 1);
  assert.equal(result.duplicate, false);
  assert.equal(captured.allocation.capitalizedAmount, 50);
  assert.equal(captured.allocation.expenseRecognized, 50);
  assert.equal(captured.allocation.roundingDifference, 0);
  assert.equal(captured.allocation.previousBatchCost, 10);
  assert.equal(captured.allocation.newBatchCost, 20);
  assert.equal(captured.landedCost.inventoryIncrease, 50);
  assert.equal(captured.landedCost.expenseRecognized, 50);
  assert.equal(captured.landedCost.roundingDifference, 0);

  const debit = captured.journal.lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = captured.journal.lines.reduce((sum, line) => sum + line.credit, 0);
  assert.equal(debit, 100);
  assert.equal(credit, 100);
  assert.deepEqual(
    captured.journal.lines.map((line) => [line.accountCode, line.debit, line.credit]),
    [
      ["1200", 50, 0],
      ["5000", 50, 0],
      ["2100", 0, 100],
    ]
  );
});

test("frontend exposes draft, allocation, posting, export and lifecycle controls", () => {
  assert.match(appSource, /LandedCostAllocation/);
  assert.match(appSource, /\/purchases\/landed-costs/);
  assert.match(sidebarSource, /Landed Cost Allocation/);
  assert.match(
    permissionSource,
    /"\/purchases\/landed-costs": "purchases\.landed-cost\.view"/
  );
  assert.match(frontendServiceSource, /\/purchases\/landed-costs/);
  assert.match(frontendServiceSource, /Idempotency-Key/);
  assert.match(frontendPageSource, /BY_QUANTITY/);
  assert.match(frontendPageSource, /BY_VALUE/);
  assert.match(frontendPageSource, /MANUAL/);
  assert.match(frontendPageSource, /Post to Inventory & Accounting/);
  assert.match(frontendPageSource, /Expense Recognized/);
  assert.match(frontendPageSource, /CSV/);
  assert.match(frontendPageSource, /Excel/);
});

test("company backups include landed costs, charges and allocation history", () => {
  assert.match(backupSource, /landedCosts:/);
  assert.match(backupSource, /landedCostCharges:/);
  assert.match(backupSource, /landedCostAllocations:/);
  assert.match(backupSource, /prisma\.landedCost\.findMany/);
  assert.match(backupSource, /charges:\s*\{/);
  assert.match(backupSource, /allocations:\s*\{/);
});
