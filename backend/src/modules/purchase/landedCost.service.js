"use strict";

const { createHash, randomUUID } = require("node:crypto");
const prisma = require("../../config/prisma");
const accounting = require("../finance/accounting.service");

const CHARGE_TYPES = new Set([
  "FREIGHT",
  "CUSTOMS",
  "INSURANCE",
  "TRANSPORT",
  "HANDLING",
  "OTHER",
]);
const ALLOCATION_METHODS = new Set(["BY_QUANTITY", "BY_VALUE", "MANUAL"]);
const PAYMENT_METHODS = new Set([
  "CASH",
  "CARD",
  "SCAN",
  "DEPOSIT",
  "CHEQUE",
  "BANK",
  "BKASH",
  "NAGAD",
  "ROCKET",
  "PAYPAL",
  "STRIPE",
]);
const ELIGIBLE_PURCHASE_STATUSES = ["RECEIVED", "PARTIALLY_RETURNED"];
const LANDED_COST_STATUSES = new Set(["DRAFT", "POSTED", "CANCELLED"]);
const MAX_CHARGES = 20;
const MAX_OPTIONS_PURCHASES = 250;
const MAX_EXPORT_ROWS = 10000;

const httpError = (statusCode, message, extra = {}) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  Object.assign(error, extra);
  return error;
};

const money = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const cents = (value) => Math.round(money(value) * 100);
const fromCents = (value) => money(Number(value || 0) / 100);
const fourDecimals = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 10000) / 10000;

const hashPayload = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

const normalizePage = (value, fallback = 1) =>
  Math.max(1, Number.parseInt(value, 10) || fallback);
const normalizeLimit = (value, fallback = 10, maximum = 100) =>
  Math.min(maximum, Math.max(1, Number.parseInt(value, 10) || fallback));

const normalizeText = (value, maximum, label, { required = false } = {}) => {
  const text = String(value || "").trim();
  if (required && !text) throw httpError(400, `${label} is required`);
  if (text.length > maximum) {
    throw httpError(400, `${label} must be ${maximum} characters or fewer`);
  }
  return text || null;
};

const normalizeRequestId = (value, label = "requestId") => {
  const requestId = String(value || "").trim();
  if (!/^[A-Za-z0-9:_-]{8,120}$/.test(requestId)) {
    throw httpError(
      400,
      `${label} must contain 8-120 letters, numbers, colons, underscores or hyphens`
    );
  }
  return requestId;
};

const normalizeDate = (value, label = "Effective date") => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) throw httpError(400, `${label} is invalid`);
  return date;
};

const normalizeAmount = (value, label, { positive = false } = {}) => {
  const amount = money(value);
  if (!Number.isFinite(Number(value)) || amount < 0 || amount > 1_000_000_000_000) {
    throw httpError(400, `${label} must be between 0 and 1,000,000,000,000`);
  }
  if (positive && amount <= 0) throw httpError(400, `${label} must be greater than 0`);
  return amount;
};

const runSerializable = async (work, attempts = 3) => {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 45000,
      });
    } catch (error) {
      if (error?.code !== "P2034" || attempt === attempts) throw error;
    }
  }
  throw httpError(409, "Landed-cost transaction could not be serialized");
};

const actorSelect = {
  id: true,
  fullName: true,
  email: true,
  roleType: true,
};

const purchaseItemInclude = {
  product: {
    select: {
      id: true,
      name: true,
      sku: true,
      itemCode: true,
      costPrice: true,
      price: true,
    },
  },
  productBatch: {
    select: {
      id: true,
      companyId: true,
      productId: true,
      batchNo: true,
      quantity: true,
      costPrice: true,
      sellingPrice: true,
      warehouseId: true,
      storeId: true,
      status: true,
      updatedAt: true,
    },
  },
};

const purchaseInclude = {
  supplier: { select: { id: true, code: true, name: true, status: true } },
  warehouse: { select: { id: true, name: true, status: true } },
  store: { select: { id: true, name: true, status: true } },
  items: { include: purchaseItemInclude },
};

const detailInclude = {
  purchase: { include: purchaseInclude },
  createdBy: { select: actorSelect },
  postedBy: { select: actorSelect },
  cancelledBy: { select: actorSelect },
  charges: {
    orderBy: { createdAt: "asc" },
    include: {
      allocations: {
        orderBy: { createdAt: "asc" },
        include: {
          purchaseItem: { include: purchaseItemInclude },
          product: { select: { id: true, name: true, sku: true, itemCode: true } },
          productBatch: {
            select: {
              id: true,
              batchNo: true,
              quantity: true,
              costPrice: true,
              warehouseId: true,
              storeId: true,
              status: true,
            },
          },
        },
      },
    },
  },
  allocations: {
    orderBy: { createdAt: "asc" },
    include: {
      charge: { select: { id: true, type: true, allocationMethod: true, amount: true } },
      purchaseItem: { include: purchaseItemInclude },
      product: { select: { id: true, name: true, sku: true, itemCode: true } },
      productBatch: {
        select: {
          id: true,
          batchNo: true,
          quantity: true,
          costPrice: true,
          warehouseId: true,
          storeId: true,
          status: true,
        },
      },
    },
  },
};

const normalizePurchaseItem = (item) => {
  const purchasedQuantity = Number(item.quantity || 0);
  const returnedQuantity = Number(item.returnedQuantity || 0);
  const basisQuantity = Math.max(purchasedQuantity - returnedQuantity, 0);
  const unitCost = money(item.costPrice);
  return {
    ...item,
    quantity: purchasedQuantity,
    returnedQuantity,
    basisQuantity,
    costPrice: unitCost,
    subtotal: money(item.subtotal),
    basisValue: money(basisQuantity * unitCost),
    product: item.product
      ? {
          ...item.product,
          costPrice: money(item.product.costPrice),
          price: money(item.product.price),
        }
      : null,
    productBatch: item.productBatch
      ? {
          ...item.productBatch,
          quantity: Number(item.productBatch.quantity || 0),
          costPrice: money(item.productBatch.costPrice),
          sellingPrice:
            item.productBatch.sellingPrice == null
              ? null
              : money(item.productBatch.sellingPrice),
        }
      : null,
  };
};

const serializePurchase = (purchase) => ({
  ...purchase,
  totalAmount: money(purchase.totalAmount),
  originalTotalAmount:
    purchase.originalTotalAmount == null ? null : money(purchase.originalTotalAmount),
  netTotalAmount:
    purchase.netTotalAmount == null ? null : money(purchase.netTotalAmount),
  paidAmount: money(purchase.paidAmount),
  dueAmount: money(purchase.dueAmount),
  returnCreditTotal: money(purchase.returnCreditTotal),
  items: (purchase.items || []).map(normalizePurchaseItem),
});

const serializeAllocation = (allocation) => ({
  ...allocation,
  basisQuantity: Number(allocation.basisQuantity || 0),
  basisValue: money(allocation.basisValue),
  allocatedAmount: money(allocation.allocatedAmount),
  perUnitIncrement: fourDecimals(allocation.perUnitIncrement),
  batchQuantityAtPost:
    allocation.batchQuantityAtPost == null
      ? null
      : Number(allocation.batchQuantityAtPost),
  previousBatchCost:
    allocation.previousBatchCost == null
      ? null
      : money(allocation.previousBatchCost),
  newBatchCost:
    allocation.newBatchCost == null ? null : money(allocation.newBatchCost),
  capitalizedAmount: money(allocation.capitalizedAmount),
  expenseRecognized: money(allocation.expenseRecognized),
  roundingDifference: money(allocation.roundingDifference),
  purchaseItem: allocation.purchaseItem
    ? normalizePurchaseItem(allocation.purchaseItem)
    : null,
  productBatch: allocation.productBatch
    ? {
        ...allocation.productBatch,
        quantity: Number(allocation.productBatch.quantity || 0),
        costPrice: money(allocation.productBatch.costPrice),
      }
    : null,
});

const serializeLandedCost = (record) => ({
  ...record,
  totalCost: money(record.totalCost),
  paidAmount: money(record.paidAmount),
  dueAmount: money(record.dueAmount),
  inventoryIncrease: money(record.inventoryIncrease),
  expenseRecognized: money(record.expenseRecognized),
  roundingDifference: money(record.roundingDifference),
  purchase: record.purchase ? serializePurchase(record.purchase) : null,
  charges: (record.charges || []).map((charge) => ({
    ...charge,
    amount: money(charge.amount),
    allocations: (charge.allocations || []).map(serializeAllocation),
  })),
  allocations: (record.allocations || []).map(serializeAllocation),
});

const allocateCentsByWeights = ({ totalCents, entries }) => {
  if (!Number.isSafeInteger(totalCents) || totalCents < 0) {
    throw httpError(400, "Allocation total is invalid");
  }
  const normalized = entries.map((entry) => ({
    ...entry,
    weight: Number(entry.weight || 0),
  }));
  const totalWeight = normalized.reduce((sum, entry) => sum + entry.weight, 0);
  if (!(totalWeight > 0)) {
    throw httpError(400, "The selected allocation basis has no positive value");
  }

  const rows = normalized.map((entry) => {
    const exact = (totalCents * entry.weight) / totalWeight;
    const floor = Math.floor(exact);
    return {
      ...entry,
      allocatedCents: floor,
      remainder: exact - floor,
    };
  });
  let remaining = totalCents - rows.reduce((sum, row) => sum + row.allocatedCents, 0);
  rows
    .slice()
    .sort(
      (left, right) =>
        right.remainder - left.remainder ||
        String(left.purchaseItemId).localeCompare(String(right.purchaseItemId))
    )
    .forEach((row) => {
      if (remaining <= 0) return;
      const target = rows.find((item) => item.purchaseItemId === row.purchaseItemId);
      target.allocatedCents += 1;
      remaining -= 1;
    });
  return rows;
};

const normalizeCharges = (charges) => {
  if (!Array.isArray(charges) || charges.length < 1) {
    throw httpError(400, "Add at least one landed-cost charge");
  }
  if (charges.length > MAX_CHARGES) {
    throw httpError(400, `A landed cost can contain at most ${MAX_CHARGES} charges`);
  }

  return charges.map((charge, index) => {
    const type = String(charge?.type || "").trim().toUpperCase();
    const allocationMethod = String(charge?.allocationMethod || "")
      .trim()
      .toUpperCase();
    if (!CHARGE_TYPES.has(type)) {
      throw httpError(400, `Charge ${index + 1} has an invalid type`);
    }
    if (!ALLOCATION_METHODS.has(allocationMethod)) {
      throw httpError(400, `Charge ${index + 1} has an invalid allocation method`);
    }
    const amount = normalizeAmount(charge?.amount, `Charge ${index + 1} amount`, {
      positive: true,
    });
    const description = normalizeText(
      charge?.description,
      500,
      `Charge ${index + 1} description`
    );
    const manualAllocations = Array.isArray(charge?.manualAllocations)
      ? charge.manualAllocations.map((allocation) => ({
          purchaseItemId: String(allocation?.purchaseItemId || "").trim(),
          amount: normalizeAmount(
            allocation?.amount,
            `Charge ${index + 1} manual allocation`
          ),
        }))
      : [];
    return { type, allocationMethod, amount, description, manualAllocations };
  });
};

const normalizeDraftPayload = (payload = {}) => {
  const purchaseId = String(payload.purchaseId || "").trim();
  if (!purchaseId) throw httpError(400, "Purchase is required");
  const referenceNo = normalizeText(payload.referenceNo, 120, "Reference number");
  const effectiveDate = normalizeDate(payload.effectiveDate);
  const vendorName = normalizeText(payload.vendorName, 200, "Vendor name");
  const notes = normalizeText(payload.notes, 2000, "Notes");
  const charges = normalizeCharges(payload.charges);
  const totalCost = money(charges.reduce((sum, charge) => sum + charge.amount, 0));
  const paidAmount = normalizeAmount(payload.paidAmount || 0, "Paid amount");
  if (paidAmount > totalCost) {
    throw httpError(400, "Paid amount cannot exceed total landed cost");
  }
  const dueAmount = money(totalCost - paidAmount);
  const paymentMethod =
    paidAmount > 0
      ? String(payload.paymentMethod || "CASH").trim().toUpperCase()
      : payload.paymentMethod
        ? String(payload.paymentMethod).trim().toUpperCase()
        : null;
  if (paymentMethod && !PAYMENT_METHODS.has(paymentMethod)) {
    throw httpError(400, "Payment method is invalid for landed cost");
  }
  return {
    purchaseId,
    referenceNo,
    effectiveDate,
    vendorName,
    notes,
    charges,
    totalCost,
    paidAmount,
    dueAmount,
    paymentMethod,
  };
};

const generateReferenceNo = () => {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `LC-${date}-${randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
};

const ensurePurchase = async (tx, companyId, purchaseId) => {
  const purchase = await tx.purchase.findFirst({
    where: { id: purchaseId, companyId },
    include: purchaseInclude,
  });
  if (!purchase) throw httpError(404, "Purchase not found");
  if (!ELIGIBLE_PURCHASE_STATUSES.includes(purchase.status)) {
    throw httpError(
      409,
      "Landed cost can only be allocated to a received or partially returned purchase"
    );
  }

  const eligibleItems = (purchase.items || [])
    .map(normalizePurchaseItem)
    .filter((item) => item.basisQuantity > 0);
  if (!eligibleItems.length) {
    throw httpError(409, "This purchase has no remaining received quantity to allocate");
  }
  for (const item of eligibleItems) {
    if (!item.productBatchId || !item.productBatch) {
      throw httpError(
        409,
        `Purchase item ${item.product?.name || item.id} is not linked to an inventory batch`
      );
    }
    if (
      item.productBatch.companyId !== companyId ||
      item.productBatch.productId !== item.productId
    ) {
      throw httpError(409, "A purchase item is linked to an invalid company or product batch");
    }
  }
  return { purchase, eligibleItems };
};

const calculateChargeAllocations = (eligibleItems, charges) => {
  const itemById = new Map(eligibleItems.map((item) => [item.id, item]));
  return charges.map((charge) => {
    let rows;
    const totalCents = cents(charge.amount);

    if (charge.allocationMethod === "MANUAL") {
      const manualById = new Map();
      for (const manual of charge.manualAllocations) {
        if (!manual.purchaseItemId || !itemById.has(manual.purchaseItemId)) {
          throw httpError(400, "A manual allocation references an invalid purchase item");
        }
        if (manualById.has(manual.purchaseItemId)) {
          throw httpError(400, "A purchase item appears more than once in manual allocations");
        }
        manualById.set(manual.purchaseItemId, cents(manual.amount));
      }
      const manualTotal = [...manualById.values()].reduce((sum, value) => sum + value, 0);
      if (manualTotal !== totalCents) {
        throw httpError(
          400,
          `Manual allocations for ${charge.type.toLowerCase()} must equal ${charge.amount.toFixed(2)}`
        );
      }
      rows = eligibleItems.map((item) => ({
        purchaseItemId: item.id,
        allocatedCents: manualById.get(item.id) || 0,
      }));
    } else {
      rows = allocateCentsByWeights({
        totalCents,
        entries: eligibleItems.map((item) => ({
          purchaseItemId: item.id,
          weight:
            charge.allocationMethod === "BY_QUANTITY"
              ? item.basisQuantity
              : cents(item.basisValue),
        })),
      });
    }

    return {
      ...charge,
      allocations: rows.map((row) => {
        const item = itemById.get(row.purchaseItemId);
        return {
          purchaseItemId: item.id,
          productId: item.productId,
          productBatchId: item.productBatchId,
          basisQuantity: item.basisQuantity,
          basisValue: item.basisValue,
          allocatedAmount: fromCents(row.allocatedCents),
        };
      }),
    };
  });
};

const draftFingerprint = (normalized) => ({
  purchaseId: normalized.purchaseId,
  referenceNo: normalized.referenceNo || "",
  effectiveDate: normalized.effectiveDate.toISOString(),
  vendorName: normalized.vendorName || "",
  notes: normalized.notes || "",
  paidAmount: normalized.paidAmount,
  paymentMethod: normalized.paymentMethod || "",
  charges: normalized.charges.map((charge) => ({
    type: charge.type,
    allocationMethod: charge.allocationMethod,
    description: charge.description || "",
    amount: charge.amount,
    manualAllocations: charge.manualAllocations
      .slice()
      .sort((a, b) => a.purchaseItemId.localeCompare(b.purchaseItemId)),
  })),
});

const createChargesAndAllocations = async (
  tx,
  { companyId, landedCostId, calculatedCharges }
) => {
  for (const charge of calculatedCharges) {
    const createdCharge = await tx.landedCostCharge.create({
      data: {
        companyId,
        landedCostId,
        type: charge.type,
        allocationMethod: charge.allocationMethod,
        description: charge.description,
        amount: charge.amount,
      },
    });
    await tx.landedCostAllocation.createMany({
      data: charge.allocations.map((allocation) => ({
        companyId,
        landedCostId,
        chargeId: createdCharge.id,
        ...allocation,
      })),
    });
  }
};

const getLandedCostOptions = async ({ companyId }) => {
  const purchases = await prisma.purchase.findMany({
    where: { companyId, status: { in: ELIGIBLE_PURCHASE_STATUSES } },
    orderBy: { createdAt: "desc" },
    take: MAX_OPTIONS_PURCHASES,
    include: purchaseInclude,
  });
  return {
    purchases: purchases
      .map(serializePurchase)
      .filter((purchase) =>
        purchase.items.some(
          (item) => item.basisQuantity > 0 && item.productBatchId && item.productBatch
        )
      ),
    chargeTypes: [...CHARGE_TYPES],
    allocationMethods: [...ALLOCATION_METHODS],
    paymentMethods: [...PAYMENT_METHODS],
    truncated: purchases.length === MAX_OPTIONS_PURCHASES,
  };
};

const listLandedCosts = async ({ companyId, query = {} }) => {
  const page = normalizePage(query.page);
  const limit = normalizeLimit(query.limit);
  const search = String(query.search || "").trim();
  const status = String(query.status || "").trim().toUpperCase();
  const purchaseId = String(query.purchaseId || "").trim();
  if (status && status !== "ALL" && !LANDED_COST_STATUSES.has(status)) {
    throw httpError(400, "Landed-cost status filter is invalid");
  }
  const where = {
    companyId,
    ...(status && status !== "ALL" && { status }),
    ...(purchaseId && purchaseId !== "all" && { purchaseId }),
    ...(search && {
      OR: [
        { referenceNo: { contains: search, mode: "insensitive" } },
        { vendorName: { contains: search, mode: "insensitive" } },
        {
          purchase: {
            is: { referenceNo: { contains: search, mode: "insensitive" } },
          },
        },
        {
          purchase: {
            is: {
              supplier: {
                is: { name: { contains: search, mode: "insensitive" } },
              },
            },
          },
        },
      ],
    }),
  };

  const [records, total, aggregate, statusGroups] = await Promise.all([
    prisma.landedCost.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ effectiveDate: "desc" }, { createdAt: "desc" }],
      include: {
        purchase: {
          select: {
            id: true,
            referenceNo: true,
            status: true,
            supplier: { select: { id: true, name: true } },
          },
        },
        createdBy: { select: actorSelect },
        postedBy: { select: actorSelect },
        _count: { select: { charges: true, allocations: true } },
      },
    }),
    prisma.landedCost.count({ where }),
    prisma.landedCost.aggregate({
      where,
      _sum: {
        totalCost: true,
        inventoryIncrease: true,
        expenseRecognized: true,
        roundingDifference: true,
      },
    }),
    prisma.landedCost.groupBy({
      by: ["status"],
      where: { companyId },
      _count: { _all: true },
      _sum: { totalCost: true },
    }),
  ]);

  const statusSummary = Object.fromEntries(
    statusGroups.map((group) => [
      group.status,
      { count: group._count._all, totalCost: money(group._sum.totalCost) },
    ])
  );
  return {
    landedCosts: records.map(serializeLandedCost),
    summary: {
      totalCost: money(aggregate._sum.totalCost),
      inventoryIncrease: money(aggregate._sum.inventoryIncrease),
      expenseRecognized: money(aggregate._sum.expenseRecognized),
      roundingDifference: money(aggregate._sum.roundingDifference),
      draftCount: statusSummary.DRAFT?.count || 0,
      postedCount: statusSummary.POSTED?.count || 0,
      cancelledCount: statusSummary.CANCELLED?.count || 0,
      postedTotal: statusSummary.POSTED?.totalCost || 0,
    },
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const getLandedCost = async ({ companyId, id }) => {
  const record = await prisma.landedCost.findFirst({
    where: { id, companyId },
    include: detailInclude,
  });
  if (!record) throw httpError(404, "Landed cost not found");
  return { landedCost: serializeLandedCost(record) };
};

const createLandedCost = async ({ companyId, userId, payload = {} }) => {
  const normalized = normalizeDraftPayload(payload);
  const requestId = normalizeRequestId(
    payload.requestId || `LANDED-COST-CREATE:${randomUUID()}`
  );
  const requestHash = hashPayload(draftFingerprint(normalized));

  return runSerializable(async (tx) => {
    const duplicate = await tx.landedCost.findFirst({
      where: { companyId, createRequestId: requestId },
      include: detailInclude,
    });
    if (duplicate) {
      if (duplicate.createRequestHash !== requestHash) {
        throw httpError(409, "This create request ID was already used with different data");
      }
      return { landedCost: serializeLandedCost(duplicate), duplicate: true };
    }

    const { purchase, eligibleItems } = await ensurePurchase(
      tx,
      companyId,
      normalized.purchaseId
    );
    const referenceNo = normalized.referenceNo || generateReferenceNo();
    const duplicateReference = await tx.landedCost.findFirst({
      where: { companyId, referenceNo },
      select: { id: true },
    });
    if (duplicateReference) throw httpError(409, "Landed-cost reference already exists");

    const calculatedCharges = calculateChargeAllocations(
      eligibleItems,
      normalized.charges
    );
    const created = await tx.landedCost.create({
      data: {
        companyId,
        purchaseId: purchase.id,
        referenceNo,
        effectiveDate: normalized.effectiveDate,
        vendorName: normalized.vendorName,
        notes: normalized.notes,
        totalCost: normalized.totalCost,
        paidAmount: normalized.paidAmount,
        dueAmount: normalized.dueAmount,
        paymentMethod: normalized.paymentMethod,
        createRequestId: requestId,
        createRequestHash: requestHash,
        createdById: userId,
      },
    });
    await createChargesAndAllocations(tx, {
      companyId,
      landedCostId: created.id,
      calculatedCharges,
    });
    await tx.auditLog.create({
      data: {
        companyId,
        userId,
        module: "purchases",
        action: "LANDED_COST_CREATE",
        entityType: "LandedCost",
        entityId: created.id,
        description: `Created draft landed cost ${referenceNo} for purchase ${purchase.referenceNo}`,
        metadata: {
          purchaseId: purchase.id,
          totalCost: normalized.totalCost,
          chargeCount: calculatedCharges.length,
          requestId,
        },
      },
    });

    const result = await tx.landedCost.findUnique({
      where: { id: created.id },
      include: detailInclude,
    });
    return { landedCost: serializeLandedCost(result), duplicate: false };
  });
};

const updateLandedCost = async ({ companyId, userId, id, payload = {} }) => {
  const normalized = normalizeDraftPayload(payload);
  return runSerializable(async (tx) => {
    const existing = await tx.landedCost.findFirst({
      where: { id, companyId },
      select: { id: true, status: true, referenceNo: true },
    });
    if (!existing) throw httpError(404, "Landed cost not found");
    if (existing.status !== "DRAFT") {
      throw httpError(409, "Only draft landed costs can be edited");
    }
    const referenceNo = normalized.referenceNo || existing.referenceNo;
    const duplicateReference = await tx.landedCost.findFirst({
      where: { companyId, referenceNo, id: { not: id } },
      select: { id: true },
    });
    if (duplicateReference) throw httpError(409, "Landed-cost reference already exists");

    const { purchase, eligibleItems } = await ensurePurchase(
      tx,
      companyId,
      normalized.purchaseId
    );
    const calculatedCharges = calculateChargeAllocations(
      eligibleItems,
      normalized.charges
    );

    await tx.landedCostAllocation.deleteMany({ where: { companyId, landedCostId: id } });
    await tx.landedCostCharge.deleteMany({ where: { companyId, landedCostId: id } });
    await tx.landedCost.update({
      where: { id },
      data: {
        purchaseId: purchase.id,
        referenceNo,
        effectiveDate: normalized.effectiveDate,
        vendorName: normalized.vendorName,
        notes: normalized.notes,
        totalCost: normalized.totalCost,
        paidAmount: normalized.paidAmount,
        dueAmount: normalized.dueAmount,
        paymentMethod: normalized.paymentMethod,
        inventoryIncrease: 0,
        expenseRecognized: 0,
        roundingDifference: 0,
      },
    });
    await createChargesAndAllocations(tx, {
      companyId,
      landedCostId: id,
      calculatedCharges,
    });
    await tx.auditLog.create({
      data: {
        companyId,
        userId,
        module: "purchases",
        action: "LANDED_COST_UPDATE",
        entityType: "LandedCost",
        entityId: id,
        description: `Updated draft landed cost ${referenceNo}`,
        metadata: {
          purchaseId: purchase.id,
          totalCost: normalized.totalCost,
          chargeCount: calculatedCharges.length,
        },
      },
    });
    const result = await tx.landedCost.findUnique({ where: { id }, include: detailInclude });
    return { landedCost: serializeLandedCost(result) };
  });
};

const calculateBatchCapitalizationTargets = (allocations, batchQuantity) => {
  const itemBasis = new Map();
  for (const allocation of allocations) {
    const basisQuantity = Number(allocation.basisQuantity || 0);
    if (!Number.isInteger(basisQuantity) || basisQuantity <= 0) {
      throw httpError(409, "A landed-cost allocation has an invalid quantity basis");
    }
    const existing = itemBasis.get(allocation.purchaseItemId);
    if (existing != null && existing !== basisQuantity) {
      throw httpError(409, "A purchase item has inconsistent landed-cost quantity bases");
    }
    itemBasis.set(allocation.purchaseItemId, basisQuantity);
  }

  const totalBasisQuantity = [...itemBasis.values()].reduce(
    (sum, quantity) => sum + quantity,
    0
  );
  const attributableQuantity = Math.min(
    Math.max(Number(batchQuantity || 0), 0),
    totalBasisQuantity
  );
  const remainingRows = allocateCentsByWeights({
    totalCents: attributableQuantity,
    entries: [...itemBasis.entries()].map(([purchaseItemId, weight]) => ({
      purchaseItemId,
      weight,
    })),
  });
  const remainingByItem = new Map(
    remainingRows.map((row) => [row.purchaseItemId, row.allocatedCents])
  );

  const rows = allocations.map((allocation) => {
    const allocatedCents = cents(allocation.allocatedAmount);
    const basisQuantity = Number(allocation.basisQuantity || 0);
    const remainingQuantity = remainingByItem.get(allocation.purchaseItemId) || 0;
    const exactCapitalized =
      basisQuantity > 0
        ? (allocatedCents * remainingQuantity) / basisQuantity
        : 0;
    return {
      ...allocation,
      allocatedCents,
      remainingQuantity,
      exactCapitalized,
      targetCapitalizedCents: Math.floor(exactCapitalized),
      remainder: exactCapitalized - Math.floor(exactCapitalized),
    };
  });

  const targetTotalCents = Math.round(
    rows.reduce((sum, row) => sum + row.exactCapitalized, 0)
  );
  let remainderCents =
    targetTotalCents -
    rows.reduce((sum, row) => sum + row.targetCapitalizedCents, 0);
  for (const row of rows
    .slice()
    .sort(
      (left, right) =>
        right.remainder - left.remainder || String(left.id).localeCompare(String(right.id))
    )) {
    if (remainderCents <= 0) break;
    const target = rows.find((entry) => entry.id === row.id);
    target.targetCapitalizedCents += 1;
    remainderCents -= 1;
  }

  return {
    totalBasisQuantity,
    attributableQuantity,
    targetTotalCents,
    rows,
  };
};

const distributeCapitalizedCents = (targets, capitalizedCents) => {
  const targetTotal = targets.reduce(
    (sum, target) => sum + Number(target.targetCapitalizedCents || 0),
    0
  );
  if (targetTotal <= 0 || capitalizedCents <= 0) {
    return targets.map((target) => ({ ...target, capitalizedCents: 0 }));
  }
  return allocateCentsByWeights({
    totalCents: Math.max(0, capitalizedCents),
    entries: targets.map((target) => ({
      ...target,
      purchaseItemId: target.id,
      weight: target.targetCapitalizedCents,
    })),
  }).map((row) => ({ ...row, id: row.purchaseItemId }));
};

const makeAccountLine = (accountMap, key, debit = 0, credit = 0, memo = null) => {
  const account = accountMap.get(key);
  if (!account) throw httpError(500, `System account ${key} is missing`);
  return {
    accountId: account.id,
    accountType: account.accountType,
    accountCode: account.code,
    accountName: account.name,
    debit: money(debit),
    credit: money(credit),
    memo,
  };
};

const postLandedCost = async ({ companyId, userId, id, payload = {} }) => {
  const requestId = normalizeRequestId(
    payload.requestId || `LANDED-COST-POST:${randomUUID()}`
  );
  const requestHash = hashPayload({ id, requestId, action: "POST" });

  return runSerializable(async (tx) => {
    const requestOwner = await tx.landedCost.findFirst({
      where: { companyId, postRequestId: requestId },
      include: detailInclude,
    });
    if (requestOwner) {
      if (requestOwner.id !== id || requestOwner.postRequestHash !== requestHash) {
        throw httpError(409, "This posting request ID was already used for another operation");
      }
      return { landedCost: serializeLandedCost(requestOwner), duplicate: true };
    }

    const record = await tx.landedCost.findFirst({
      where: { id, companyId },
      include: detailInclude,
    });
    if (!record) throw httpError(404, "Landed cost not found");
    if (record.status === "POSTED") {
      return { landedCost: serializeLandedCost(record), duplicate: true };
    }
    if (record.status !== "DRAFT") {
      throw httpError(409, "Cancelled landed costs cannot be posted");
    }
    if (!record.charges.length || !record.allocations.length) {
      throw httpError(409, "The landed cost has no allocation rows");
    }

    await accounting.assertPeriodOpen(tx, {
      companyId,
      entryDate: record.effectiveDate,
      userId,
    });

    const { purchase, eligibleItems } = await ensurePurchase(tx, companyId, record.purchaseId);
    const currentItemById = new Map(eligibleItems.map((item) => [item.id, item]));
    for (const allocation of record.allocations) {
      const current = currentItemById.get(allocation.purchaseItemId);
      if (!current) {
        throw httpError(
          409,
          "Purchase quantities changed after the landed-cost draft. Update the draft before posting"
        );
      }
      if (
        current.productId !== allocation.productId ||
        current.productBatchId !== allocation.productBatchId ||
        current.basisQuantity !== Number(allocation.basisQuantity) ||
        money(current.basisValue) !== money(allocation.basisValue)
      ) {
        throw httpError(
          409,
          "Purchase item or return data changed after allocation. Update the draft before posting"
        );
      }
    }

    const batchIds = [...new Set(record.allocations.map((item) => item.productBatchId))];
    const batches = await tx.productBatch.findMany({
      where: { id: { in: batchIds }, companyId },
      select: {
        id: true,
        companyId: true,
        productId: true,
        batchNo: true,
        quantity: true,
        costPrice: true,
        status: true,
      },
    });
    const batchById = new Map(batches.map((batch) => [batch.id, batch]));
    const transferredBatchRows = await tx.stockMovement.findMany({
      where: {
        companyId,
        productBatchId: { in: batchIds },
        type: "TRANSFER_OUT",
      },
      select: { productBatchId: true },
      distinct: ["productBatchId"],
    });
    const transferredBatchIds = new Set(
      transferredBatchRows.map((movement) => movement.productBatchId)
    );
    const allocationsByBatch = new Map();
    for (const allocation of record.allocations) {
      const batch = batchById.get(allocation.productBatchId);
      if (!batch || batch.productId !== allocation.productId) {
        throw httpError(409, "An allocated inventory batch is missing or invalid");
      }
      const batchQuantity = Number(batch.quantity || 0);
      if (!Number.isInteger(batchQuantity) || batchQuantity < 0) {
        throw httpError(409, `Batch ${batch.batchNo} has an invalid stock quantity`);
      }
      if (!batch.status && batchQuantity > 0) {
        throw httpError(409, `Batch ${batch.batchNo} is inactive while it still has stock`);
      }
      const rows = allocationsByBatch.get(batch.id) || [];
      rows.push(allocation);
      allocationsByBatch.set(batch.id, rows);
    }

    let inventoryIncrease = 0;
    let expenseRecognized = 0;
    let roundingDifference = 0;
    const productIds = new Set();

    for (const [batchId, allocations] of allocationsByBatch.entries()) {
      const batch = batchById.get(batchId);
      const batchQuantity = Number(batch.quantity || 0);
      const previousCost = money(batch.costPrice);
      const targets = calculateBatchCapitalizationTargets(allocations, batchQuantity);
      if (
        targets.attributableQuantity < targets.totalBasisQuantity &&
        transferredBatchIds.has(batchId)
      ) {
        throw httpError(
          409,
          `Batch ${batch.batchNo} was transferred after receipt. Post landed cost before transfer, or use a transfer-aware cost reallocation workflow`
        );
      }
      const desiredCapitalized = fromCents(targets.targetTotalCents);
      const newCost =
        batchQuantity > 0 && desiredCapitalized > 0
          ? money(previousCost + desiredCapitalized / batchQuantity)
          : previousCost;
      const batchInventoryIncrease = money((newCost - previousCost) * batchQuantity);
      const actualInventoryCents = cents(batchInventoryIncrease);

      inventoryIncrease = money(inventoryIncrease + batchInventoryIncrease);
      productIds.add(batch.productId);

      if (newCost !== previousCost) {
        await tx.productBatch.update({
          where: { id: batchId },
          data: { costPrice: newCost },
        });
      }

      const distributed = distributeCapitalizedCents(
        targets.rows,
        actualInventoryCents
      );
      const distributedById = new Map(distributed.map((row) => [row.id, row]));
      for (const target of targets.rows) {
        const actualCapitalizedCents =
          distributedById.get(target.id)?.allocatedCents || 0;
        const itemExpenseCents =
          target.allocatedCents - target.targetCapitalizedCents;
        const itemRoundingCents =
          target.targetCapitalizedCents - actualCapitalizedCents;
        const capitalized = fromCents(actualCapitalizedCents);
        const itemExpense = fromCents(itemExpenseCents);
        const itemRounding = fromCents(itemRoundingCents);

        expenseRecognized = money(expenseRecognized + itemExpense);
        roundingDifference = money(roundingDifference + itemRounding);

        await tx.landedCostAllocation.update({
          where: { id: target.id },
          data: {
            batchQuantityAtPost: batchQuantity,
            previousBatchCost: previousCost,
            newBatchCost: newCost,
            capitalizedAmount: capitalized,
            expenseRecognized: itemExpense,
            roundingDifference: itemRounding,
            perUnitIncrement: fourDecimals(
              money(target.allocatedAmount) / Number(target.basisQuantity || 1)
            ),
          },
        });
      }
    }

    const reconciledTotal = money(
      inventoryIncrease + expenseRecognized + roundingDifference
    );
    if (reconciledTotal !== money(record.totalCost)) {
      throw httpError(
        500,
        `Landed-cost posting did not reconcile: expected ${money(record.totalCost)}, got ${reconciledTotal}`
      );
    }

    for (const productId of productIds) {
      const activeBatches = await tx.productBatch.findMany({
        where: { companyId, productId, status: true, quantity: { gt: 0 } },
        select: { quantity: true, costPrice: true },
      });
      const totalQuantity = activeBatches.reduce(
        (sum, batch) => sum + Number(batch.quantity || 0),
        0
      );
      if (totalQuantity > 0) {
        const weightedCost = money(
          activeBatches.reduce(
            (sum, batch) =>
              sum + Number(batch.quantity || 0) * money(batch.costPrice),
            0
          ) / totalQuantity
        );
        await tx.product.update({
          where: { id: productId },
          data: { costPrice: weightedCost },
        });
      }
    }

    const accounts = await accounting.ensureDefaultAccounts(tx, companyId, userId);
    const accountMap = new Map(
      accounts.filter((account) => account.systemKey).map((account) => [account.systemKey, account])
    );
    const lines = [];
    if (inventoryIncrease > 0) {
      lines.push(
        makeAccountLine(
          accountMap,
          "INVENTORY",
          inventoryIncrease,
          0,
          `Capitalize ${record.referenceNo}`
        )
      );
    }
    const netExpense = money(expenseRecognized + roundingDifference);
    if (netExpense > 0) {
      lines.push(
        makeAccountLine(
          accountMap,
          "OPERATING_EXPENSE",
          netExpense,
          0,
          "Landed cost for consumed stock and unit-cost rounding"
        )
      );
    } else if (netExpense < 0) {
      lines.push(
        makeAccountLine(
          accountMap,
          "OPERATING_EXPENSE",
          0,
          Math.abs(netExpense),
          "Landed-cost unit-cost rounding reversal"
        )
      );
    }
    const paidAmount = money(record.paidAmount);
    const dueAmount = money(record.dueAmount);
    if (paidAmount > 0) {
      const paymentAccount = record.paymentMethod === "CASH" ? "CASH_ON_HAND" : "BANK";
      lines.push(
        makeAccountLine(
          accountMap,
          paymentAccount,
          0,
          paidAmount,
          `Paid ${record.vendorName || "landed-cost vendor"}`
        )
      );
    }
    if (dueAmount > 0) {
      lines.push(
        makeAccountLine(
          accountMap,
          "ACCOUNTS_PAYABLE",
          0,
          dueAmount,
          `Due to ${record.vendorName || "landed-cost vendor"}`
        )
      );
    }
    await accounting.postSourceEntryTx(tx, {
      companyId,
      userId,
      sourceType: "LANDED_COST",
      sourceId: record.id,
      entryDate: record.effectiveDate,
      description: `Landed cost ${record.referenceNo} for purchase ${purchase.referenceNo}`,
      lines,
      requestHash,
    });

    await tx.landedCost.update({
      where: { id: record.id },
      data: {
        status: "POSTED",
        inventoryIncrease,
        expenseRecognized,
        roundingDifference,
        postRequestId: requestId,
        postRequestHash: requestHash,
        postedById: userId,
        postedAt: new Date(),
      },
    });
    await tx.auditLog.create({
      data: {
        companyId,
        userId,
        module: "purchases",
        action: "LANDED_COST_POST",
        entityType: "LandedCost",
        entityId: record.id,
        description: `Posted landed cost ${record.referenceNo}`,
        metadata: {
          purchaseId: purchase.id,
          purchaseReference: purchase.referenceNo,
          totalCost: money(record.totalCost),
          inventoryIncrease,
          expenseRecognized,
          roundingDifference,
          batchCount: allocationsByBatch.size,
          requestId,
        },
      },
    });

    const posted = await tx.landedCost.findUnique({
      where: { id: record.id },
      include: detailInclude,
    });
    return { landedCost: serializeLandedCost(posted), duplicate: false };
  });
};

const cancelLandedCost = async ({ companyId, userId, id, payload = {} }) => {
  const cancellationNote = normalizeText(payload.cancellationNote, 2000, "Cancellation note", {
    required: true,
  });
  return runSerializable(async (tx) => {
    const record = await tx.landedCost.findFirst({ where: { id, companyId } });
    if (!record) throw httpError(404, "Landed cost not found");
    if (record.status === "CANCELLED") {
      const duplicate = await tx.landedCost.findUnique({ where: { id }, include: detailInclude });
      return { landedCost: serializeLandedCost(duplicate), duplicate: true };
    }
    if (record.status !== "DRAFT") {
      throw httpError(409, "Posted landed costs cannot be cancelled; use an accounting reversal workflow");
    }
    await tx.landedCost.update({
      where: { id },
      data: {
        status: "CANCELLED",
        cancellationNote,
        cancelledById: userId,
        cancelledAt: new Date(),
      },
    });
    await tx.auditLog.create({
      data: {
        companyId,
        userId,
        module: "purchases",
        action: "LANDED_COST_CANCEL",
        entityType: "LandedCost",
        entityId: id,
        description: `Cancelled landed cost ${record.referenceNo}`,
        metadata: { cancellationNote },
      },
    });
    const cancelled = await tx.landedCost.findUnique({ where: { id }, include: detailInclude });
    return { landedCost: serializeLandedCost(cancelled), duplicate: false };
  });
};

const deleteLandedCost = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const record = await tx.landedCost.findFirst({ where: { id, companyId } });
    if (!record) throw httpError(404, "Landed cost not found");
    if (record.status !== "DRAFT") {
      throw httpError(409, "Only draft landed costs can be deleted");
    }
    await tx.landedCost.delete({ where: { id } });
    await tx.auditLog.create({
      data: {
        companyId,
        userId,
        module: "purchases",
        action: "LANDED_COST_DELETE",
        entityType: "LandedCost",
        entityId: id,
        description: `Deleted draft landed cost ${record.referenceNo}`,
        metadata: { purchaseId: record.purchaseId, totalCost: money(record.totalCost) },
      },
    });
    return { id };
  });

const getLandedCostExportRows = async ({ companyId, id }) => {
  const record = await prisma.landedCost.findFirst({
    where: { id, companyId },
    include: detailInclude,
  });
  if (!record) throw httpError(404, "Landed cost not found");
  if (record.allocations.length > MAX_EXPORT_ROWS) {
    throw httpError(413, `Export is limited to ${MAX_EXPORT_ROWS.toLocaleString()} allocation rows`);
  }
  const serialized = serializeLandedCost(record);
  return {
    landedCost: serialized,
    rows: serialized.allocations.map((allocation) => ({
      referenceNo: serialized.referenceNo,
      status: serialized.status,
      effectiveDate: serialized.effectiveDate,
      purchaseReference: serialized.purchase?.referenceNo || "",
      supplier: serialized.purchase?.supplier?.name || "",
      chargeType: allocation.charge?.type || "",
      allocationMethod: allocation.charge?.allocationMethod || "",
      product: allocation.product?.name || "",
      sku: allocation.product?.sku || "",
      batchNo: allocation.productBatch?.batchNo || "",
      basisQuantity: allocation.basisQuantity,
      basisValue: allocation.basisValue,
      allocatedAmount: allocation.allocatedAmount,
      perUnitIncrement: allocation.perUnitIncrement,
      previousBatchCost: allocation.previousBatchCost,
      newBatchCost: allocation.newBatchCost,
      capitalizedAmount: allocation.capitalizedAmount,
      expenseRecognized: allocation.expenseRecognized,
      roundingDifference: allocation.roundingDifference,
    })),
  };
};

module.exports = {
  CHARGE_TYPES,
  ALLOCATION_METHODS,
  getLandedCostOptions,
  listLandedCosts,
  getLandedCost,
  createLandedCost,
  updateLandedCost,
  postLandedCost,
  cancelLandedCost,
  deleteLandedCost,
  getLandedCostExportRows,
  _private: {
    money,
    cents,
    fromCents,
    allocateCentsByWeights,
    calculateChargeAllocations,
    calculateBatchCapitalizationTargets,
    distributeCapitalizedCents,
    normalizeDraftPayload,
  },
};
