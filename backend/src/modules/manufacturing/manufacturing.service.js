"use strict";

const { createHash, randomUUID } = require("node:crypto");
const prisma = require("../../config/prisma");
const accounting = require("../finance/accounting.service");

const BOM_STATUSES = new Set(["DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"]);
const ORDER_STATUSES = new Set([
  "DRAFT",
  "RELEASED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
]);
const OPEN_COUNT_STATUSES = ["IN_PROGRESS", "SUBMITTED", "APPROVED"];
const MAX_BOM_ITEMS = 100;
const MAX_EXPORT_ROWS = 10000;

const httpError = (statusCode, message, extra = {}) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  Object.assign(error, extra);
  return error;
};

const money = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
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

const normalizePositiveInt = (value, label, maximum = 100000000) => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed <= 0 || parsed > maximum) {
    throw httpError(400, `${label} must be a positive whole number`);
  }
  return parsed;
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

const normalizeDate = (value, label, { required = false } = {}) => {
  if (!value && !required) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw httpError(400, `${label} is invalid`);
  return date;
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
  throw httpError(409, "Manufacturing transaction could not be serialized");
};

const actorSelect = {
  id: true,
  fullName: true,
  email: true,
  roleType: true,
};

const productSelect = {
  id: true,
  name: true,
  sku: true,
  itemCode: true,
  quantity: true,
  costPrice: true,
  price: true,
  status: true,
  updatedAt: true,
};

const bomInclude = {
  finishedProduct: { select: productSelect },
  createdBy: { select: actorSelect },
  items: {
    orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    include: { componentProduct: { select: productSelect } },
  },
};

const orderInclude = {
  bom: { include: bomInclude },
  finishedProduct: { select: productSelect },
  warehouse: { select: { id: true, name: true, status: true } },
  store: { select: { id: true, name: true, status: true } },
  createdBy: { select: actorSelect },
  releasedBy: { select: actorSelect },
  completedBy: { select: actorSelect },
  cancelledBy: { select: actorSelect },
  materials: {
    orderBy: [
      { componentProductId: "asc" },
      { allocationPosition: "asc" },
      { createdAt: "asc" },
    ],
    include: {
      componentProduct: { select: productSelect },
      productBatch: {
        select: {
          id: true,
          batchNo: true,
          quantity: true,
          costPrice: true,
          expiryDate: true,
          warehouseId: true,
          storeId: true,
          status: true,
          updatedAt: true,
        },
      },
    },
  },
  materialReplans: {
    orderBy: { sequence: "asc" },
    include: { createdBy: { select: actorSelect } },
  },
  output: {
    include: {
      product: { select: productSelect },
      productBatch: {
        select: {
          id: true,
          batchNo: true,
          quantity: true,
          costPrice: true,
          warehouseId: true,
          storeId: true,
          manufacturedDate: true,
          expiryDate: true,
          updatedAt: true,
        },
      },
    },
  },
  completions: {
    orderBy: { sequence: "asc" },
    include: {
      completedBy: { select: actorSelect },
      reversedBy: { select: actorSelect },
      productBatch: {
        select: {
          id: true,
          batchNo: true,
          quantity: true,
          costPrice: true,
          manufacturedDate: true,
          expiryDate: true,
        },
      },
      materials: { orderBy: { createdAt: "asc" } },
    },
  },
  events: {
    orderBy: { createdAt: "asc" },
    include: { actor: { select: actorSelect } },
  },
};

const serializeProduct = (product) =>
  product
    ? {
        ...product,
        quantity: Number(product.quantity || 0),
        costPrice: money(product.costPrice),
        price: money(product.price),
      }
    : null;

const serializeBom = (bom) => ({
  ...bom,
  version: Number(bom.version || 0),
  yieldQuantity: Number(bom.yieldQuantity || 0),
  finishedProduct: serializeProduct(bom.finishedProduct),
  items: (bom.items || []).map((item) => ({
    ...item,
    quantity: Number(item.quantity || 0),
    wastagePercent: fourDecimals(item.wastagePercent),
    componentProduct: serializeProduct(item.componentProduct),
  })),
});

const getMaterialPlanSummary = (order) => {
  const materials = order.materials || [];
  const currentMaterials = materials.filter(
    (material) => material.isActiveAllocation !== false
  );
  const shortages = [];

  for (const item of order.bom?.items || []) {
    const componentMaterials = materials.filter(
      (material) => material.componentProductId === item.componentProductId
    );
    const currentComponentMaterials = currentMaterials.filter(
      (material) => material.componentProductId === item.componentProductId
    );
    const consumedQuantity = componentMaterials.reduce(
      (sum, material) => sum + Number(material.consumedQuantity || 0),
      0
    );
    const requiredQuantity = Math.ceil(
      (Number(item.quantity) *
        Number(order.plannedQuantity) *
        (1 + Number(item.wastagePercent || 0) / 100)) /
        Number(order.bom.yieldQuantity)
    );
    const remainingRequired = Math.max(0, requiredQuantity - consumedQuantity);
    let remainingToAllocate = remainingRequired;
    let unavailableAllocated = 0;

    for (const material of currentComponentMaterials) {
      if (remainingToAllocate <= 0) break;
      const plannedRemaining = Math.max(
        0,
        Number(material.plannedQuantity || 0) -
          Number(material.consumedQuantity || 0)
      );
      const expectedFromBatch = Math.min(remainingToAllocate, plannedRemaining);
      const batchAvailable = material.productBatch?.status === false
        ? 0
        : Math.max(0, Number(material.productBatch?.quantity || 0));
      unavailableAllocated += Math.max(
        0,
        expectedFromBatch - Math.min(expectedFromBatch, batchAvailable)
      );
      remainingToAllocate -= expectedFromBatch;
    }

    const shortageQuantity = remainingToAllocate + unavailableAllocated;
    if (shortageQuantity > 0) {
      shortages.push({
        componentProductId: item.componentProductId,
        componentName: item.componentProduct?.name || "Component",
        requiredQuantity,
        consumedQuantity,
        remainingRequired,
        shortageQuantity,
      });
    }
  }

  const latestReplan = (order.materialReplans || []).at(-1) || null;
  const trackShortages = ["RELEASED", "IN_PROGRESS"].includes(order.status);
  return {
    revision: Math.max(
      1,
      ...materials.map((material) => Number(material.allocationRevision || 1))
    ),
    activeLineCount: currentMaterials.length,
    historicalLineCount: materials.length - currentMaterials.length,
    needsReplan: trackShortages && shortages.length > 0,
    shortages: trackShortages ? shortages : [],
    replanCount: Number(order.materialReplans?.length || 0),
    lastReplannedAt: latestReplan?.createdAt || null,
  };
};

const serializeOrder = (order) => ({
  ...order,
  plannedQuantity: Number(order.plannedQuantity || 0),
  completedQuantity: Number(order.completedQuantity || 0),
  remainingQuantity: Math.max(
    0,
    Number(order.plannedQuantity || 0) - Number(order.completedQuantity || 0)
  ),
  totalMaterialCost: money(order.totalMaterialCost),
  outputUnitCost: fourDecimals(order.outputUnitCost),
  finishedProduct: serializeProduct(order.finishedProduct),
  bom: order.bom ? serializeBom(order.bom) : null,
  materialPlan: getMaterialPlanSummary(order),
  materials: (order.materials || []).map((material) => ({
    ...material,
    plannedQuantity: Number(material.plannedQuantity || 0),
    consumedQuantity: Number(material.consumedQuantity || 0),
    snapshotBatchQuantity: Number(material.snapshotBatchQuantity || 0),
    isActiveAllocation: material.isActiveAllocation !== false,
    allocationRevision: Number(material.allocationRevision || 1),
    allocationPosition: Number(material.allocationPosition || 0),
    unitCost: fourDecimals(material.unitCost),
    totalCost: money(material.totalCost),
    componentProduct: serializeProduct(material.componentProduct),
    productBatch: material.productBatch
      ? {
          ...material.productBatch,
          quantity: Number(material.productBatch.quantity || 0),
          costPrice: money(material.productBatch.costPrice),
        }
      : null,
  })),
  materialReplans: (order.materialReplans || []).map((replan) => ({
    ...replan,
    sequence: Number(replan.sequence || 0),
    beforePlan: Array.isArray(replan.beforePlan) ? replan.beforePlan : [],
    afterPlan: Array.isArray(replan.afterPlan) ? replan.afterPlan : [],
  })),
  output: order.output
    ? {
        ...order.output,
        quantity: Number(order.output.quantity || 0),
        unitCost: fourDecimals(order.output.unitCost),
        totalCost: money(order.output.totalCost),
        product: serializeProduct(order.output.product),
        productBatch: order.output.productBatch
          ? {
              ...order.output.productBatch,
              quantity: Number(order.output.productBatch.quantity || 0),
              costPrice: money(order.output.productBatch.costPrice),
            }
          : null,
      }
    : null,
  completions: (order.completions || []).map((completion) => ({
    ...completion,
    sequence: Number(completion.sequence || 0),
    quantity: Number(completion.quantity || 0),
    materialCost: money(completion.materialCost),
    unitCost: fourDecimals(completion.unitCost),
    outputBatchQuantityBefore:
      completion.outputBatchQuantityBefore == null
        ? null
        : Number(completion.outputBatchQuantityBefore),
    outputBatchCostBefore:
      completion.outputBatchCostBefore == null
        ? null
        : money(completion.outputBatchCostBefore),
    finishedProductQuantityBefore:
      completion.finishedProductQuantityBefore == null
        ? null
        : Number(completion.finishedProductQuantityBefore),
    finishedProductCostBefore:
      completion.finishedProductCostBefore == null
        ? null
        : money(completion.finishedProductCostBefore),
    outputBatchQuantityAfter:
      completion.outputBatchQuantityAfter == null
        ? null
        : Number(completion.outputBatchQuantityAfter),
    outputBatchCostAfter:
      completion.outputBatchCostAfter == null
        ? null
        : money(completion.outputBatchCostAfter),
    finishedProductQuantityAfter:
      completion.finishedProductQuantityAfter == null
        ? null
        : Number(completion.finishedProductQuantityAfter),
    finishedProductCostAfter:
      completion.finishedProductCostAfter == null
        ? null
        : money(completion.finishedProductCostAfter),
    productBatch: completion.productBatch
      ? {
          ...completion.productBatch,
          quantity: Number(completion.productBatch.quantity || 0),
          costPrice: money(completion.productBatch.costPrice),
        }
      : null,
    materials: (completion.materials || []).map((material) => ({
      ...material,
      quantity: Number(material.quantity || 0),
      unitCost: fourDecimals(material.unitCost),
      totalCost: money(material.totalCost),
      batchQuantityAfter:
        material.batchQuantityAfter == null
          ? null
          : Number(material.batchQuantityAfter),
      batchCostAfter:
        material.batchCostAfter == null
          ? null
          : money(material.batchCostAfter),
      productQuantityAfter:
        material.productQuantityAfter == null
          ? null
          : Number(material.productQuantityAfter),
    })),
  })),
});

const normalizeBomPayload = (payload = {}) => {
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (!items.length) throw httpError(400, "At least one BOM component is required");
  if (items.length > MAX_BOM_ITEMS) {
    throw httpError(400, `A BOM is limited to ${MAX_BOM_ITEMS} components`);
  }
  const finishedProductId = normalizeText(
    payload.finishedProductId,
    100,
    "Finished product",
    { required: true }
  );
  const seen = new Set();
  const normalizedItems = items.map((item, index) => {
    const componentProductId = normalizeText(
      item.componentProductId,
      100,
      `Component ${index + 1}`,
      { required: true }
    );
    if (componentProductId === finishedProductId) {
      throw httpError(400, "A product cannot be a component of its own BOM");
    }
    if (seen.has(componentProductId)) {
      throw httpError(400, "Each component product may appear only once in a BOM");
    }
    seen.add(componentProductId);
    const wastagePercent = fourDecimals(item.wastagePercent || 0);
    if (!Number.isFinite(Number(item.wastagePercent || 0)) || wastagePercent < 0 || wastagePercent > 100) {
      throw httpError(400, "Component wastage must be between 0 and 100 percent");
    }
    return {
      componentProductId,
      quantity: normalizePositiveInt(item.quantity, `Component ${index + 1} quantity`),
      wastagePercent,
      sortOrder: Number.isInteger(Number(item.sortOrder))
        ? Number(item.sortOrder)
        : index,
      note: normalizeText(item.note, 500, "Component note"),
    };
  });
  return {
    code: normalizeText(payload.code, 60, "BOM code", { required: true }),
    name: normalizeText(payload.name, 160, "BOM name", { required: true }),
    version: normalizePositiveInt(payload.version || 1, "Version", 100000),
    finishedProductId,
    yieldQuantity: normalizePositiveInt(payload.yieldQuantity || 1, "Yield quantity"),
    notes: normalizeText(payload.notes, 2000, "Notes"),
    items: normalizedItems,
  };
};

const normalizeLocation = (payload = {}) => {
  const warehouseId = String(payload.warehouseId || "").trim() || null;
  const storeId = String(payload.storeId || "").trim() || null;
  if ((warehouseId && storeId) || (!warehouseId && !storeId)) {
    throw httpError(400, "Select exactly one warehouse or store");
  }
  return { warehouseId, storeId };
};

const normalizeOrderPayload = (payload = {}) => ({
  bomId: normalizeText(payload.bomId, 100, "BOM", { required: true }),
  ...normalizeLocation(payload),
  orderNo: normalizeText(payload.orderNo, 80, "Order number"),
  plannedQuantity: normalizePositiveInt(payload.plannedQuantity, "Planned quantity"),
  outputBatchNo: normalizeText(payload.outputBatchNo, 120, "Output batch number"),
  manufacturedDate: normalizeDate(payload.manufacturedDate, "Manufactured date"),
  expiryDate: normalizeDate(payload.expiryDate, "Expiry date"),
  notes: normalizeText(payload.notes, 2000, "Notes"),
});

const locationWhere = ({ warehouseId, storeId }) =>
  warehouseId ? { warehouseId } : { storeId };

const validateLocation = async (tx, companyId, location) => {
  if (location.warehouseId) {
    const warehouse = await tx.warehouse.findFirst({
      where: { id: location.warehouseId, companyId, status: true },
      select: { id: true, name: true },
    });
    if (!warehouse) throw httpError(404, "Active warehouse not found");
    return { warehouse, store: null };
  }
  const store = await tx.store.findFirst({
    where: { id: location.storeId, companyId, status: true },
    select: { id: true, name: true },
  });
  if (!store) throw httpError(404, "Active store not found");
  return { warehouse: null, store };
};

const ensureBomProducts = async (tx, companyId, normalized) => {
  const ids = [
    normalized.finishedProductId,
    ...normalized.items.map((item) => item.componentProductId),
  ];
  const products = await tx.product.findMany({
    where: { companyId, id: { in: ids }, status: true },
    select: productSelect,
  });
  if (products.length !== new Set(ids).size) {
    throw httpError(400, "One or more BOM products are missing, inactive, or belong to another company");
  }
  return new Map(products.map((product) => [product.id, product]));
};

const assertNoBomCycle = async (tx, companyId, normalized, ignoredBomId = null) => {
  const activeBoms = await tx.billOfMaterial.findMany({
    where: {
      companyId,
      status: "ACTIVE",
      ...(ignoredBomId ? { id: { not: ignoredBomId } } : {}),
    },
    select: {
      finishedProductId: true,
      items: { select: { componentProductId: true } },
    },
  });
  const graph = new Map();
  for (const bom of activeBoms) {
    graph.set(
      bom.finishedProductId,
      bom.items.map((item) => item.componentProductId)
    );
  }
  graph.set(
    normalized.finishedProductId,
    normalized.items.map((item) => item.componentProductId)
  );
  const start = normalized.finishedProductId;
  const visit = (node, stack = new Set()) => {
    if (stack.has(node)) return true;
    const children = graph.get(node) || [];
    if (!children.length) return false;
    const next = new Set(stack);
    next.add(node);
    return children.some((child) => visit(child, next));
  };
  if (visit(start)) throw httpError(409, "Activating this BOM would create a manufacturing cycle");
};

const addEvent = (tx, {
  companyId,
  manufacturingOrderId,
  action,
  fromStatus = null,
  toStatus = null,
  actorId = null,
  note = null,
  metadata = {},
}) =>
  tx.manufacturingEvent.create({
    data: {
      companyId,
      manufacturingOrderId,
      action,
      fromStatus,
      toStatus,
      actorId,
      note,
      metadata,
    },
  });

const audit = (tx, data) =>
  tx.auditLog.create({
    data: {
      module: "manufacturing",
      ...data,
    },
  });

const generateBomCode = () =>
  `BOM-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID()
    .replaceAll("-", "")
    .slice(0, 6)
    .toUpperCase()}`;
const generateOrderNo = () =>
  `MO-${new Date().toISOString().slice(0, 10).replaceAll("-", "")}-${randomUUID()
    .replaceAll("-", "")
    .slice(0, 8)
    .toUpperCase()}`;

const getManufacturingOptions = async ({ companyId }) => {
  const [products, boms, warehouses, stores] = await Promise.all([
    prisma.product.findMany({
      where: { companyId, status: true },
      select: productSelect,
      orderBy: { name: "asc" },
      take: 1000,
    }),
    prisma.billOfMaterial.findMany({
      where: { companyId, status: "ACTIVE" },
      include: bomInclude,
      orderBy: [{ name: "asc" }, { version: "desc" }],
      take: 500,
    }),
    prisma.warehouse.findMany({
      where: { companyId, status: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.store.findMany({
      where: { companyId, status: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);
  return {
    products: products.map(serializeProduct),
    boms: boms.map(serializeBom),
    warehouses,
    stores,
  };
};

const listBoms = async ({ companyId, query = {} }) => {
  const page = normalizePage(query.page);
  const limit = normalizeLimit(query.limit);
  const status = String(query.status || "").toUpperCase();
  if (status && !BOM_STATUSES.has(status)) throw httpError(400, "Invalid BOM status");
  const search = String(query.search || "").trim();
  const where = {
    companyId,
    ...(status ? { status } : {}),
    ...(query.finishedProductId ? { finishedProductId: String(query.finishedProductId) } : {}),
    ...(search
      ? {
          OR: [
            { code: { contains: search, mode: "insensitive" } },
            { name: { contains: search, mode: "insensitive" } },
            { finishedProduct: { name: { contains: search, mode: "insensitive" } } },
            { finishedProduct: { sku: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, grouped] = await Promise.all([
    prisma.billOfMaterial.findMany({
      where,
      include: bomInclude,
      orderBy: [{ updatedAt: "desc" }, { createdAt: "desc" }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.billOfMaterial.count({ where }),
    prisma.billOfMaterial.groupBy({
      by: ["status"],
      where: { companyId },
      _count: { _all: true },
    }),
  ]);
  return {
    boms: rows.map(serializeBom),
    summary: Object.fromEntries(grouped.map((row) => [row.status, row._count._all])),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
};

const getBom = async ({ companyId, id }) => {
  const bom = await prisma.billOfMaterial.findFirst({
    where: { id, companyId },
    include: bomInclude,
  });
  if (!bom) throw httpError(404, "Bill of material not found");
  return { bom: serializeBom(bom) };
};

const createBom = async ({ companyId, userId, payload = {} }) => {
  const normalized = normalizeBomPayload({
    ...payload,
    code: payload.code || generateBomCode(),
  });
  return runSerializable(async (tx) => {
    await ensureBomProducts(tx, companyId, normalized);
    const duplicate = await tx.billOfMaterial.findFirst({
      where: { companyId, code: normalized.code, version: normalized.version },
      select: { id: true },
    });
    if (duplicate) throw httpError(409, "BOM code and version already exist");
    const bom = await tx.billOfMaterial.create({
      data: {
        companyId,
        code: normalized.code,
        name: normalized.name,
        version: normalized.version,
        finishedProductId: normalized.finishedProductId,
        yieldQuantity: normalized.yieldQuantity,
        notes: normalized.notes,
        createdById: userId,
        items: {
          create: normalized.items.map((item) => ({ companyId, ...item })),
        },
      },
      include: bomInclude,
    });
    await audit(tx, {
      companyId,
      userId,
      action: "BOM_CREATE",
      entityType: "BillOfMaterial",
      entityId: bom.id,
      description: `Created BOM ${bom.code} v${bom.version}`,
      metadata: {
        finishedProductId: bom.finishedProductId,
        itemCount: normalized.items.length,
        yieldQuantity: normalized.yieldQuantity,
      },
    });
    return { bom: serializeBom(bom) };
  });
};

const updateBom = async ({ companyId, userId, id, payload = {} }) => {
  const normalized = normalizeBomPayload(payload);
  return runSerializable(async (tx) => {
    const existing = await tx.billOfMaterial.findFirst({ where: { id, companyId } });
    if (!existing) throw httpError(404, "Bill of material not found");
    if (existing.status !== "DRAFT") {
      throw httpError(409, "Only draft BOM revisions can be edited");
    }
    await ensureBomProducts(tx, companyId, normalized);
    const duplicate = await tx.billOfMaterial.findFirst({
      where: {
        companyId,
        code: normalized.code,
        version: normalized.version,
        id: { not: id },
      },
      select: { id: true },
    });
    if (duplicate) throw httpError(409, "BOM code and version already exist");
    await tx.billOfMaterialItem.deleteMany({ where: { companyId, bomId: id } });
    const bom = await tx.billOfMaterial.update({
      where: { id },
      data: {
        code: normalized.code,
        name: normalized.name,
        version: normalized.version,
        finishedProductId: normalized.finishedProductId,
        yieldQuantity: normalized.yieldQuantity,
        notes: normalized.notes,
        items: {
          create: normalized.items.map((item) => ({ companyId, ...item })),
        },
      },
      include: bomInclude,
    });
    await audit(tx, {
      companyId,
      userId,
      action: "BOM_UPDATE",
      entityType: "BillOfMaterial",
      entityId: id,
      description: `Updated BOM ${bom.code} v${bom.version}`,
      metadata: { itemCount: normalized.items.length },
    });
    return { bom: serializeBom(bom) };
  });
};

const activateBom = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const existing = await tx.billOfMaterial.findFirst({
      where: { id, companyId },
      include: bomInclude,
    });
    if (!existing) throw httpError(404, "Bill of material not found");
    if (existing.status === "ACTIVE") return { bom: serializeBom(existing), duplicate: true };
    if (!["DRAFT", "INACTIVE"].includes(existing.status)) {
      throw httpError(409, "Archived BOM revisions cannot be activated");
    }
    if (!existing.items.length) throw httpError(409, "A BOM must contain components before activation");
    await ensureBomProducts(tx, companyId, {
      finishedProductId: existing.finishedProductId,
      items: existing.items.map((item) => ({ componentProductId: item.componentProductId })),
    });
    await assertNoBomCycle(
      tx,
      companyId,
      {
        finishedProductId: existing.finishedProductId,
        items: existing.items.map((item) => ({ componentProductId: item.componentProductId })),
      },
      id
    );
    await tx.billOfMaterial.updateMany({
      where: {
        companyId,
        finishedProductId: existing.finishedProductId,
        status: "ACTIVE",
        id: { not: id },
      },
      data: { status: "INACTIVE" },
    });
    const bom = await tx.billOfMaterial.update({
      where: { id },
      data: { status: "ACTIVE" },
      include: bomInclude,
    });
    await audit(tx, {
      companyId,
      userId,
      action: "BOM_ACTIVATE",
      entityType: "BillOfMaterial",
      entityId: id,
      description: `Activated BOM ${bom.code} v${bom.version}`,
      metadata: { finishedProductId: bom.finishedProductId },
    });
    return { bom: serializeBom(bom), duplicate: false };
  });

const archiveBom = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const existing = await tx.billOfMaterial.findFirst({ where: { id, companyId } });
    if (!existing) throw httpError(404, "Bill of material not found");
    if (existing.status === "ARCHIVED") return { bom: serializeBom(await tx.billOfMaterial.findUnique({ where: { id }, include: bomInclude })), duplicate: true };
    const openOrders = await tx.manufacturingOrder.count({
      where: { companyId, bomId: id, status: { in: ["DRAFT", "RELEASED", "IN_PROGRESS"] } },
    });
    if (openOrders) throw httpError(409, "This BOM has open manufacturing orders and cannot be archived");
    const bom = await tx.billOfMaterial.update({
      where: { id },
      data: { status: "ARCHIVED" },
      include: bomInclude,
    });
    await audit(tx, {
      companyId,
      userId,
      action: "BOM_ARCHIVE",
      entityType: "BillOfMaterial",
      entityId: id,
      description: `Archived BOM ${bom.code} v${bom.version}`,
    });
    return { bom: serializeBom(bom), duplicate: false };
  });

const deleteBom = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const existing = await tx.billOfMaterial.findFirst({ where: { id, companyId } });
    if (!existing) throw httpError(404, "Bill of material not found");
    if (existing.status !== "DRAFT") throw httpError(409, "Only draft BOM revisions can be deleted");
    const orderCount = await tx.manufacturingOrder.count({ where: { companyId, bomId: id } });
    if (orderCount) throw httpError(409, "A BOM used by a manufacturing order cannot be deleted");
    await tx.billOfMaterial.delete({ where: { id } });
    await audit(tx, {
      companyId,
      userId,
      action: "BOM_DELETE",
      entityType: "BillOfMaterial",
      entityId: id,
      description: `Deleted draft BOM ${existing.code} v${existing.version}`,
    });
    return { id };
  });

const listOrders = async ({ companyId, query = {} }) => {
  const page = normalizePage(query.page);
  const limit = normalizeLimit(query.limit);
  const status = String(query.status || "").toUpperCase();
  if (status && !ORDER_STATUSES.has(status)) throw httpError(400, "Invalid manufacturing status");
  const search = String(query.search || "").trim();
  const where = {
    companyId,
    ...(status ? { status } : {}),
    ...(query.bomId ? { bomId: String(query.bomId) } : {}),
    ...(search
      ? {
          OR: [
            { orderNo: { contains: search, mode: "insensitive" } },
            { outputBatchNo: { contains: search, mode: "insensitive" } },
            { finishedProduct: { name: { contains: search, mode: "insensitive" } } },
            { finishedProduct: { sku: { contains: search, mode: "insensitive" } } },
            { bom: { code: { contains: search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
  const [rows, total, grouped, totals] = await Promise.all([
    prisma.manufacturingOrder.findMany({
      where,
      include: orderInclude,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.manufacturingOrder.count({ where }),
    prisma.manufacturingOrder.groupBy({
      by: ["status"],
      where: { companyId },
      _count: { _all: true },
    }),
    prisma.manufacturingOrder.aggregate({
      where: { companyId, status: { in: ["IN_PROGRESS", "COMPLETED"] } },
      _sum: { completedQuantity: true, totalMaterialCost: true },
    }),
  ]);
  return {
    orders: rows.map(serializeOrder),
    summary: {
      ...Object.fromEntries(grouped.map((row) => [row.status, row._count._all])),
      completedUnits: Number(totals._sum.completedQuantity || 0),
      materialCost: money(totals._sum.totalMaterialCost),
    },
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
};

const getOrder = async ({ companyId, id }) => {
  const order = await prisma.manufacturingOrder.findFirst({
    where: { id, companyId },
    include: orderInclude,
  });
  if (!order) throw httpError(404, "Manufacturing order not found");
  return { order: serializeOrder(order) };
};

const createOrder = async ({ companyId, userId, payload = {} }) => {
  const normalized = normalizeOrderPayload(payload);
  const requestId = normalizeRequestId(
    payload.requestId || `MANUFACTURING-CREATE:${randomUUID()}`
  );
  const requestHash = hashPayload({ ...normalized, requestId });
  return runSerializable(async (tx) => {
    const duplicate = await tx.manufacturingOrder.findFirst({
      where: { companyId, createRequestId: requestId },
      include: orderInclude,
    });
    if (duplicate) {
      if (duplicate.createRequestHash !== requestHash) {
        throw httpError(409, "This manufacturing request ID was already used with different data");
      }
      return { order: serializeOrder(duplicate), duplicate: true };
    }
    const bom = await tx.billOfMaterial.findFirst({
      where: { id: normalized.bomId, companyId, status: "ACTIVE" },
      include: bomInclude,
    });
    if (!bom) throw httpError(400, "Select an active bill of material");
    await validateLocation(tx, companyId, normalized);
    if (
      normalized.manufacturedDate &&
      normalized.expiryDate &&
      normalized.expiryDate < normalized.manufacturedDate
    ) {
      throw httpError(400, "Expiry date cannot be before manufactured date");
    }
    const orderNo = normalized.orderNo || generateOrderNo();
    const duplicateNo = await tx.manufacturingOrder.findFirst({
      where: { companyId, orderNo },
      select: { id: true },
    });
    if (duplicateNo) throw httpError(409, "Manufacturing order number already exists");
    const order = await tx.manufacturingOrder.create({
      data: {
        companyId,
        orderNo,
        bomId: bom.id,
        finishedProductId: bom.finishedProductId,
        warehouseId: normalized.warehouseId,
        storeId: normalized.storeId,
        plannedQuantity: normalized.plannedQuantity,
        outputBatchNo: normalized.outputBatchNo,
        manufacturedDate: normalized.manufacturedDate,
        expiryDate: normalized.expiryDate,
        notes: normalized.notes,
        createRequestId: requestId,
        createRequestHash: requestHash,
        createdById: userId,
      },
      include: orderInclude,
    });
    await addEvent(tx, {
      companyId,
      manufacturingOrderId: order.id,
      action: "CREATE",
      toStatus: "DRAFT",
      actorId: userId,
      metadata: { plannedQuantity: order.plannedQuantity, bomId: bom.id },
    });
    await audit(tx, {
      companyId,
      userId,
      action: "ORDER_CREATE",
      entityType: "ManufacturingOrder",
      entityId: order.id,
      description: `Created manufacturing order ${orderNo}`,
      metadata: {
        bomId: bom.id,
        finishedProductId: bom.finishedProductId,
        plannedQuantity: normalized.plannedQuantity,
        requestId,
      },
    });
    return { order: serializeOrder(order), duplicate: false };
  });
};

const componentRequirement = (item, orderQuantity, yieldQuantity) =>
  Math.ceil(
    (Number(item.quantity) * Number(orderQuantity) * (1 + Number(item.wastagePercent || 0) / 100)) /
      Number(yieldQuantity)
  );

const buildPartialMaterialPlan = ({
  bomItems = [],
  materials = [],
  completedQuantity = 0,
  completionQuantity,
  plannedQuantity,
  yieldQuantity,
}) => {
  const targetCompletedQuantity = Number(completedQuantity) + Number(completionQuantity);
  if (
    !Number.isInteger(targetCompletedQuantity) ||
    targetCompletedQuantity <= Number(completedQuantity) ||
    targetCompletedQuantity > Number(plannedQuantity)
  ) {
    throw httpError(400, "Completion quantity exceeds the remaining planned output");
  }

  const allocations = [];
  for (const item of bomItems) {
    const componentMaterials = materials.filter(
      (material) => material.componentProductId === item.componentProductId
    );
    const activeComponentMaterials = componentMaterials.filter(
      (material) => material.isActiveAllocation !== false
    );
    const consumedBefore = componentMaterials.reduce(
      (sum, material) => sum + Number(material.consumedQuantity || 0),
      0
    );
    const cumulativeRequirement = componentRequirement(
      item,
      targetCompletedQuantity,
      yieldQuantity
    );
    let remaining = cumulativeRequirement - consumedBefore;
    if (remaining < 0) {
      throw httpError(409, "Consumed material history exceeds the BOM requirement");
    }

    for (const material of activeComponentMaterials) {
      if (remaining <= 0) break;
      const availableAllocation =
        Number(material.plannedQuantity || 0) - Number(material.consumedQuantity || 0);
      if (availableAllocation <= 0) continue;
      const quantity = Math.min(remaining, availableAllocation);
      allocations.push({ material, quantity });
      remaining -= quantity;
    }

    if (remaining > 0) {
      throw httpError(
        409,
        `${item.componentProduct?.name || "A component"} has insufficient current material allocation. Replan the remaining materials before posting production`
      );
    }
  }

  return { targetCompletedQuantity, allocations };
};

const sortFifoBatches = (batches) =>
  batches.slice().sort((left, right) => {
    const leftExpiry = left.expiryDate ? new Date(left.expiryDate).getTime() : Number.MAX_SAFE_INTEGER;
    const rightExpiry = right.expiryDate ? new Date(right.expiryDate).getTime() : Number.MAX_SAFE_INTEGER;
    if (leftExpiry !== rightExpiry) return leftExpiry - rightExpiry;
    return new Date(left.createdAt).getTime() - new Date(right.createdAt).getTime();
  });

const buildRemainingMaterialPlan = ({
  bomItems = [],
  materials = [],
  batchesByProduct = new Map(),
  plannedQuantity,
  yieldQuantity,
}) => {
  const allocations = [];
  const shortages = [];

  for (const item of bomItems) {
    const consumedQuantity = materials
      .filter((material) => material.componentProductId === item.componentProductId)
      .reduce(
        (sum, material) => sum + Number(material.consumedQuantity || 0),
        0
      );
    const requiredQuantity = componentRequirement(
      item,
      plannedQuantity,
      yieldQuantity
    );
    if (consumedQuantity > requiredQuantity) {
      throw httpError(
        409,
        `${item.componentProduct?.name || "A component"} consumption exceeds the current BOM requirement`
      );
    }

    const remainingRequired = requiredQuantity - consumedQuantity;
    const batches = sortFifoBatches(
      batchesByProduct.get(item.componentProductId) || []
    );
    const availableQuantity = batches.reduce(
      (sum, batch) => sum + Number(batch.quantity || 0),
      0
    );
    if (availableQuantity < remainingRequired) {
      shortages.push({
        componentProductId: item.componentProductId,
        componentName: item.componentProduct?.name || "Component",
        requiredQuantity,
        consumedQuantity,
        remainingRequired,
        availableQuantity,
        shortageQuantity: remainingRequired - availableQuantity,
      });
      continue;
    }

    let remaining = remainingRequired;
    let allocationPosition = 0;
    for (const batch of batches) {
      if (remaining <= 0) break;
      const quantity = Math.min(remaining, Number(batch.quantity || 0));
      if (quantity <= 0) continue;
      allocations.push({
        componentProductId: item.componentProductId,
        componentName: item.componentProduct?.name || "Component",
        batch,
        quantity,
        allocationPosition,
      });
      allocationPosition += 1;
      remaining -= quantity;
    }
  }

  if (shortages.length) {
    const summary = shortages
      .map(
        (item) =>
          `${item.componentName}: short by ${item.shortageQuantity} unit${item.shortageQuantity === 1 ? "" : "s"}`
      )
      .join("; ");
    throw httpError(409, `Material replanning failed. ${summary}`, { shortages });
  }

  return allocations;
};

const snapshotMaterialPlan = (materials = []) =>
  materials.map((material) => ({
    materialId: material.id,
    componentProductId: material.componentProductId,
    componentName: material.componentProduct?.name || null,
    productBatchId: material.productBatchId,
    batchNo: material.productBatch?.batchNo || null,
    plannedQuantity: Number(material.plannedQuantity || 0),
    consumedQuantity: Number(material.consumedQuantity || 0),
    batchQuantity: Number(material.productBatch?.quantity || 0),
    isActiveAllocation: material.isActiveAllocation !== false,
    allocationRevision: Number(material.allocationRevision || 1),
    allocationPosition: Number(material.allocationPosition || 0),
  }));

const releaseOrder = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const existing = await tx.manufacturingOrder.findFirst({
      where: { id, companyId },
      include: orderInclude,
    });
    if (!existing) throw httpError(404, "Manufacturing order not found");
    if (existing.status === "RELEASED") return { order: serializeOrder(existing), duplicate: true };
    if (existing.status !== "DRAFT") throw httpError(409, "Only draft manufacturing orders can be released");
    if (existing.bom.status !== "ACTIVE") throw httpError(409, "The selected BOM is no longer active");
    await validateLocation(tx, companyId, existing);
    await tx.manufacturingMaterial.deleteMany({ where: { companyId, manufacturingOrderId: id } });

    const materials = [];
    for (const item of existing.bom.items) {
      const required = componentRequirement(
        item,
        existing.plannedQuantity,
        existing.bom.yieldQuantity
      );
      const rawBatches = await tx.productBatch.findMany({
        where: {
          companyId,
          productId: item.componentProductId,
          status: true,
          quantity: { gt: 0 },
          ...locationWhere(existing),
        },
        select: {
          id: true,
          batchNo: true,
          quantity: true,
          costPrice: true,
          expiryDate: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      const batches = sortFifoBatches(rawBatches);
      const available = batches.reduce((sum, batch) => sum + Number(batch.quantity || 0), 0);
      if (available < required) {
        throw httpError(
          409,
          `${item.componentProduct.name} requires ${required} units but only ${available} are available at this location`
        );
      }
      let remaining = required;
      let allocationPosition = 0;
      for (const batch of batches) {
        if (remaining <= 0) break;
        const allocated = Math.min(remaining, Number(batch.quantity));
        materials.push({
          companyId,
          manufacturingOrderId: id,
          componentProductId: item.componentProductId,
          productBatchId: batch.id,
          plannedQuantity: allocated,
          snapshotBatchQuantity: Number(batch.quantity),
          snapshotBatchUpdatedAt: batch.updatedAt,
          isActiveAllocation: true,
          allocationRevision: 1,
          allocationPosition,
        });
        allocationPosition += 1;
        remaining -= allocated;
      }
    }
    await tx.manufacturingMaterial.createMany({ data: materials });
    await tx.manufacturingOrder.update({
      where: { id },
      data: {
        status: "RELEASED",
        releasedById: userId,
        releasedAt: new Date(),
      },
    });
    await addEvent(tx, {
      companyId,
      manufacturingOrderId: id,
      action: "RELEASE",
      fromStatus: "DRAFT",
      toStatus: "RELEASED",
      actorId: userId,
      metadata: { materialLines: materials.length },
    });
    await audit(tx, {
      companyId,
      userId,
      action: "ORDER_RELEASE",
      entityType: "ManufacturingOrder",
      entityId: id,
      description: `Released manufacturing order ${existing.orderNo}`,
      metadata: { materialLines: materials.length },
    });
    const order = await tx.manufacturingOrder.findUnique({ where: { id }, include: orderInclude });
    return { order: serializeOrder(order), duplicate: false };
  });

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

const assertNoOpenStockCount = async (tx, companyId, location) => {
  const conflict = await tx.stockCount.findFirst({
    where: {
      companyId,
      status: { in: OPEN_COUNT_STATUSES },
      ...locationWhere(location),
    },
    select: { countNo: true, status: true },
  });
  if (conflict) {
    throw httpError(
      409,
      `Physical stock count ${conflict.countNo} is ${conflict.status.toLowerCase()} at this location`
    );
  }
};

const replanMaterials = async ({ companyId, userId, id, payload = {} }) => {
  const requestId = normalizeRequestId(payload.requestId, "Replan requestId");
  const reason = normalizeText(payload.reason, 2000, "Replan reason", {
    required: true,
  });
  if (reason.length < 3) {
    throw httpError(400, "Replan reason must contain at least 3 characters");
  }
  const requestHash = hashPayload({ id, requestId, reason });

  return runSerializable(async (tx) => {
    const duplicate = await tx.manufacturingMaterialReplan.findFirst({
      where: { companyId, requestId },
    });
    if (duplicate) {
      if (
        duplicate.manufacturingOrderId !== id ||
        duplicate.requestHash !== requestHash
      ) {
        throw httpError(409, "This material replan request ID was already used with different data");
      }
      const duplicateOrder = await tx.manufacturingOrder.findFirst({
        where: { id, companyId },
        include: orderInclude,
      });
      if (!duplicateOrder) throw httpError(409, "Replanned manufacturing order is missing");
      return {
        order: serializeOrder(duplicateOrder),
        replan: { ...duplicate, sequence: Number(duplicate.sequence || 0) },
        duplicate: true,
      };
    }

    const order = await tx.manufacturingOrder.findFirst({
      where: { id, companyId },
      include: orderInclude,
    });
    if (!order) throw httpError(404, "Manufacturing order not found");
    if (!["RELEASED", "IN_PROGRESS"].includes(order.status)) {
      throw httpError(
        409,
        "Only released or in-progress manufacturing orders can replan materials"
      );
    }
    if (!order.materials.length) {
      throw httpError(409, "Released material allocations are missing");
    }

    await validateLocation(tx, companyId, order);
    await assertNoOpenStockCount(tx, companyId, order);

    const componentIds = [
      ...new Set(order.bom.items.map((item) => item.componentProductId)),
    ];
    const [batches, products] = await Promise.all([
      tx.productBatch.findMany({
        where: {
          companyId,
          productId: { in: componentIds },
          status: true,
          quantity: { gt: 0 },
          ...locationWhere(order),
        },
        select: {
          id: true,
          productId: true,
          batchNo: true,
          quantity: true,
          costPrice: true,
          expiryDate: true,
          createdAt: true,
          updatedAt: true,
          status: true,
          warehouseId: true,
          storeId: true,
        },
      }),
      tx.product.findMany({
        where: { companyId, id: { in: componentIds } },
        select: { id: true, name: true, quantity: true, status: true },
      }),
    ]);

    const productById = new Map(products.map((product) => [product.id, product]));
    for (const item of order.bom.items) {
      const product = productById.get(item.componentProductId);
      if (!product) {
        throw httpError(409, `${item.componentProduct.name} is no longer available`);
      }
      const consumed = order.materials
        .filter(
          (material) =>
            material.componentProductId === item.componentProductId
        )
        .reduce(
          (sum, material) => sum + Number(material.consumedQuantity || 0),
          0
        );
      const remainingRequired = Math.max(
        0,
        componentRequirement(
          item,
          order.plannedQuantity,
          order.bom.yieldQuantity
        ) - consumed
      );
      if (Number(product.quantity || 0) < remainingRequired) {
        throw httpError(
          409,
          `${product.name} aggregate stock is lower than the ${remainingRequired} units still required`
        );
      }
    }

    const batchesByProduct = new Map();
    for (const batch of batches) {
      const rows = batchesByProduct.get(batch.productId) || [];
      rows.push(batch);
      batchesByProduct.set(batch.productId, rows);
    }
    const allocations = buildRemainingMaterialPlan({
      bomItems: order.bom.items,
      materials: order.materials,
      batchesByProduct,
      plannedQuantity: order.plannedQuantity,
      yieldQuantity: order.bom.yieldQuantity,
    });

    const sequence =
      (order.materialReplans || []).reduce(
        (maximum, replan) => Math.max(maximum, Number(replan.sequence || 0)),
        0
      ) + 1;
    const allocationRevision =
      Math.max(
        1,
        ...order.materials.map((material) =>
          Number(material.allocationRevision || 1)
        )
      ) + 1;
    const beforePlan = snapshotMaterialPlan(order.materials);
    const existingByBatch = new Map(
      order.materials.map((material) => [material.productBatchId, material])
    );
    const materialOperations = allocations.map((allocation) => {
      const existing = existingByBatch.get(allocation.batch.id);
      const consumedQuantity = Number(existing?.consumedQuantity || 0);
      return {
        id: existing?.id || randomUUID(),
        existing,
        componentProductId: allocation.componentProductId,
        componentName: allocation.componentName,
        batch: allocation.batch,
        allocationPosition: allocation.allocationPosition,
        allocatedQuantity: allocation.quantity,
        consumedQuantity,
        plannedQuantity: consumedQuantity + allocation.quantity,
      };
    });

    const afterPlanById = new Map(
      beforePlan.map((row) => [
        row.materialId,
        { ...row, isActiveAllocation: false },
      ])
    );
    for (const operation of materialOperations) {
      afterPlanById.set(operation.id, {
        materialId: operation.id,
        componentProductId: operation.componentProductId,
        componentName: operation.componentName,
        productBatchId: operation.batch.id,
        batchNo: operation.batch.batchNo,
        plannedQuantity: operation.plannedQuantity,
        consumedQuantity: operation.consumedQuantity,
        batchQuantity: Number(operation.batch.quantity || 0),
        isActiveAllocation: true,
        allocationRevision,
        allocationPosition: operation.allocationPosition,
      });
    }
    const afterPlan = [...afterPlanById.values()].sort((left, right) =>
      `${left.componentProductId}:${left.batchNo || left.productBatchId}`.localeCompare(
        `${right.componentProductId}:${right.batchNo || right.productBatchId}`
      )
    );

    const replan = await tx.manufacturingMaterialReplan.create({
      data: {
        companyId,
        manufacturingOrderId: order.id,
        requestId,
        requestHash,
        sequence,
        reason,
        beforePlan,
        afterPlan,
        createdById: userId,
      },
    });

    await tx.manufacturingMaterial.updateMany({
      where: { companyId, manufacturingOrderId: order.id },
      data: { isActiveAllocation: false },
    });
    for (const operation of materialOperations) {
      const data = {
        plannedQuantity: operation.plannedQuantity,
        snapshotBatchQuantity: Number(operation.batch.quantity || 0),
        snapshotBatchUpdatedAt: operation.batch.updatedAt,
        isActiveAllocation: true,
        allocationRevision,
        allocationPosition: operation.allocationPosition,
      };
      if (operation.existing) {
        await tx.manufacturingMaterial.update({
          where: { id: operation.id },
          data,
        });
      } else {
        await tx.manufacturingMaterial.create({
          data: {
            id: operation.id,
            companyId,
            manufacturingOrderId: order.id,
            componentProductId: operation.componentProductId,
            productBatchId: operation.batch.id,
            consumedQuantity: 0,
            ...data,
          },
        });
      }
    }

    await addEvent(tx, {
      companyId,
      manufacturingOrderId: order.id,
      action: "REPLAN_MATERIALS",
      fromStatus: order.status,
      toStatus: order.status,
      actorId: userId,
      note: reason,
      metadata: {
        replanId: replan.id,
        sequence,
        allocationRevision,
        activeMaterialLines: materialOperations.length,
        requestId,
      },
    });
    await audit(tx, {
      companyId,
      userId,
      action: "ORDER_MATERIAL_REPLAN",
      entityType: "ManufacturingOrder",
      entityId: order.id,
      description: `Replanned remaining materials for ${order.orderNo}`,
      metadata: {
        replanId: replan.id,
        sequence,
        allocationRevision,
        reason,
        activeMaterialLines: materialOperations.length,
        requestId,
      },
    });

    const replannedOrder = await tx.manufacturingOrder.findUnique({
      where: { id: order.id },
      include: orderInclude,
    });
    return {
      order: serializeOrder(replannedOrder),
      replan: { ...replan, sequence: Number(replan.sequence || 0) },
      duplicate: false,
    };
  });
};

const changedAfter = (updatedAt, completedAt) =>
  new Date(updatedAt).getTime() > new Date(completedAt).getTime();

const resolveReversalOutputState = ({
  completion,
  outputBatch,
  finishedProduct,
  outputQuantity,
  runMaterialCost,
}) => {
  const snapshotValues = [
    completion.outputBatchQuantityBefore,
    completion.outputBatchCostBefore,
    completion.finishedProductQuantityBefore,
    completion.finishedProductCostBefore,
  ];
  const snapshotValueCount = snapshotValues.filter((value) => value != null).length;
  if (snapshotValueCount > 0 && snapshotValueCount < snapshotValues.length) {
    throw httpError(409, "The production run pre-state snapshot is incomplete");
  }

  if (snapshotValueCount === snapshotValues.length) {
    const state = {
      outputBatchQuantity: Number(completion.outputBatchQuantityBefore),
      outputBatchCost: money(completion.outputBatchCostBefore),
      finishedProductQuantity: Number(completion.finishedProductQuantityBefore),
      finishedProductCost: money(completion.finishedProductCostBefore),
    };
    if (
      state.outputBatchQuantity < 0 ||
      state.outputBatchCost < 0 ||
      state.finishedProductQuantity < 0 ||
      state.finishedProductCost < 0 ||
      state.outputBatchQuantity + outputQuantity !== Number(outputBatch.quantity || 0) ||
      state.finishedProductQuantity + outputQuantity !==
        Number(finishedProduct.quantity || 0)
    ) {
      throw httpError(409, "The production run pre-state snapshot is inconsistent");
    }
    const expectedOutputBatchCost = money(
      (state.outputBatchQuantity * state.outputBatchCost + runMaterialCost) /
        Number(outputBatch.quantity || 0)
    );
    const expectedFinishedProductCost = money(
      (state.finishedProductQuantity * state.finishedProductCost + runMaterialCost) /
        Number(finishedProduct.quantity || 0)
    );
    if (
      expectedOutputBatchCost !== money(outputBatch.costPrice) ||
      expectedFinishedProductCost !== money(finishedProduct.costPrice)
    ) {
      throw httpError(409, "The production run cost snapshots are inconsistent");
    }
    return state;
  }

  const outputBatchQuantity = Number(outputBatch.quantity || 0) - outputQuantity;
  const finishedProductQuantity =
    Number(finishedProduct.quantity || 0) - outputQuantity;
  if (outputBatchQuantity < 0 || finishedProductQuantity < 0) {
    throw httpError(409, "Finished stock is lower than the production run output");
  }
  if (outputBatchQuantity !== 0 || finishedProductQuantity !== 0) {
    throw httpError(
      409,
      "This production run predates exact pre-run cost snapshots and cannot be safely reversed while pre-existing finished stock remains"
    );
  }
  return {
    outputBatchQuantity: 0,
    outputBatchCost: 0,
    finishedProductQuantity: 0,
    finishedProductCost: 0,
  };
};

const completeOrder = async ({ companyId, userId, id, payload = {} }) => {
  const requestId = normalizeRequestId(
    payload.requestId || `MANUFACTURING-COMPLETE:${randomUUID()}`
  );
  const outputBatchNo = normalizeText(payload.outputBatchNo, 120, "Output batch number");
  const completedQuantity = payload.completedQuantity == null
    ? null
    : normalizePositiveInt(payload.completedQuantity, "Completed quantity");
  const manufacturedDate = normalizeDate(payload.manufacturedDate, "Manufactured date");
  const expiryDate = normalizeDate(payload.expiryDate, "Expiry date");
  const requestHash = hashPayload({
    id,
    requestId,
    outputBatchNo,
    completedQuantity,
    manufacturedDate,
    expiryDate,
  });

  return runSerializable(async (tx) => {
    const duplicate = await tx.manufacturingCompletion.findFirst({
      where: { companyId, requestId },
      select: { manufacturingOrderId: true, requestHash: true },
    });
    if (duplicate) {
      if (duplicate.requestHash !== requestHash) {
        throw httpError(409, "This completion request ID was already used with different data");
      }
      const duplicateOrder = await tx.manufacturingOrder.findFirst({
        where: { id: duplicate.manufacturingOrderId, companyId },
        include: orderInclude,
      });
      if (!duplicateOrder) throw httpError(409, "Completed manufacturing history is missing");
      return { order: serializeOrder(duplicateOrder), duplicate: true };
    }

    const order = await tx.manufacturingOrder.findFirst({
      where: { id, companyId },
      include: orderInclude,
    });
    if (!order) throw httpError(404, "Manufacturing order not found");
    if (order.status === "COMPLETED") {
      throw httpError(409, "Manufacturing order is already completed");
    }
    if (!["RELEASED", "IN_PROGRESS"].includes(order.status)) {
      throw httpError(409, "Release the manufacturing order before completion");
    }
    if (!order.materials.length) throw httpError(409, "Released material allocations are missing");

    const remainingQuantity =
      Number(order.plannedQuantity) - Number(order.completedQuantity || 0);
    const outputQuantity = completedQuantity || remainingQuantity;
    if (outputQuantity > remainingQuantity) {
      throw httpError(400, `Only ${remainingQuantity} planned output units remain`);
    }

    if (Number(order.completedQuantity || 0) > 0) {
      const existingBatchNo = order.output?.productBatch?.batchNo || order.outputBatchNo;
      if (outputBatchNo && existingBatchNo && outputBatchNo !== existingBatchNo) {
        throw httpError(409, "Output batch cannot change after partial production has started");
      }
      if (
        manufacturedDate &&
        order.manufacturedDate &&
        manufacturedDate.getTime() !== new Date(order.manufacturedDate).getTime()
      ) {
        throw httpError(409, "Manufactured date cannot change after partial production has started");
      }
      const existingExpiry = order.expiryDate
        ? new Date(order.expiryDate).getTime()
        : null;
      const requestedExpiry = expiryDate ? expiryDate.getTime() : existingExpiry;
      if (requestedExpiry !== existingExpiry) {
        throw httpError(409, "Expiry date cannot change after partial production has started");
      }
    }

    const finalManufacturedDate = manufacturedDate || order.manufacturedDate || new Date();
    const finalExpiryDate = expiryDate || order.expiryDate;
    if (finalExpiryDate && finalExpiryDate < finalManufacturedDate) {
      throw httpError(400, "Expiry date cannot be before manufactured date");
    }
    await assertNoOpenStockCount(tx, companyId, order);

    const { targetCompletedQuantity, allocations } = buildPartialMaterialPlan({
      bomItems: order.bom.items,
      materials: order.materials,
      completedQuantity: order.completedQuantity,
      completionQuantity: outputQuantity,
      plannedQuantity: order.plannedQuantity,
      yieldQuantity: order.bom.yieldQuantity,
    });
    const sequence =
      (order.completions || []).reduce(
        (maximum, completion) => Math.max(maximum, Number(completion.sequence || 0)),
        0
      ) + 1;
    const completionId = randomUUID();
    const requirementsByProduct = new Map();
    let runMaterialCost = 0;
    const materialUpdates = [];
    for (const allocation of allocations) {
      const { material, quantity } = allocation;
      const batch = await tx.productBatch.findFirst({
        where: {
          id: material.productBatchId,
          companyId,
          productId: material.componentProductId,
          status: true,
          ...locationWhere(order),
        },
      });
      if (!batch) {
        throw httpError(409, `Component batch ${material.productBatch?.batchNo || material.productBatchId} is missing or inactive`);
      }
      if (Number(batch.quantity || 0) < quantity) {
        throw httpError(
          409,
          `Batch ${batch.batchNo} has ${batch.quantity} units but ${quantity} are required for this production run`
        );
      }
      const unitCost = fourDecimals(batch.costPrice);
      const totalCost = money(quantity * unitCost);
      const cumulativeConsumed = Number(material.consumedQuantity || 0) + quantity;
      const cumulativeCost = money(Number(material.totalCost || 0) + totalCost);
      const cumulativeUnitCost = fourDecimals(cumulativeCost / cumulativeConsumed);
      runMaterialCost = money(runMaterialCost + totalCost);
      materialUpdates.push({
        material,
        batch,
        quantity,
        unitCost,
        totalCost,
        cumulativeConsumed,
        cumulativeCost,
        cumulativeUnitCost,
      });
      requirementsByProduct.set(
        material.componentProductId,
        (requirementsByProduct.get(material.componentProductId) || 0) + quantity
      );
    }

    const componentProductQuantityAfter = new Map();
    for (const [productId, quantity] of requirementsByProduct.entries()) {
      const componentProduct = order.materials.find(
        (material) => material.componentProductId === productId
      )?.componentProduct;
      if (!componentProduct || Number(componentProduct.quantity || 0) < quantity) {
        throw httpError(409, "Component product aggregate stock is lower than its batch stock");
      }
      componentProductQuantityAfter.set(
        productId,
        Number(componentProduct.quantity || 0) - quantity
      );
      const updated = await tx.product.updateMany({
        where: { id: productId, companyId, quantity: { gte: quantity } },
        data: { quantity: { decrement: quantity } },
      });
      if (updated.count !== 1) {
        throw httpError(409, "Component product aggregate stock is lower than its batch stock");
      }
    }

    for (const row of materialUpdates) {
      const updatedBatch = await tx.productBatch.updateMany({
        where: { id: row.batch.id, companyId, quantity: { gte: row.quantity } },
        data: { quantity: { decrement: row.quantity } },
      });
      if (updatedBatch.count !== 1) {
        throw httpError(409, `Batch ${row.batch.batchNo} changed during completion`);
      }
      await tx.manufacturingMaterial.update({
        where: { id: row.material.id },
        data: {
          consumedQuantity: row.cumulativeConsumed,
          unitCost: row.cumulativeUnitCost,
          totalCost: row.cumulativeCost,
        },
      });
      await tx.stockMovement.create({
        data: {
          companyId,
          productId: row.material.componentProductId,
          productBatchId: row.batch.id,
          warehouseId: order.warehouseId,
          storeId: order.storeId,
          type: "MANUFACTURING_OUT",
          quantity: row.quantity,
          referenceNo: order.orderNo,
          note: `Material consumption for ${order.finishedProduct.name}, run ${sequence}`,
          createdById: userId,
        },
      });
    }

    const batchNo =
      order.output?.productBatch?.batchNo ||
      outputBatchNo ||
      order.outputBatchNo ||
      `MFG-${order.orderNo}`;
    let outputBatch = order.output
      ? await tx.productBatch.findFirst({
          where: {
            id: order.output.productBatchId,
            companyId,
            productId: order.finishedProductId,
            status: true,
            ...locationWhere(order),
          },
        })
      : await tx.productBatch.findFirst({
          where: {
            companyId,
            productId: order.finishedProductId,
            batchNo,
            ...locationWhere(order),
          },
        });
    if (order.output && !outputBatch) {
      throw httpError(409, "The existing manufacturing output batch is missing or inactive");
    }
    const outputBatchQuantityBefore = outputBatch
      ? Number(outputBatch.quantity || 0)
      : 0;
    const outputBatchCostBefore = outputBatch
      ? money(outputBatch.costPrice)
      : 0;
    const runUnitCost = fourDecimals(runMaterialCost / outputQuantity);
    const outputBatchCost = money(runUnitCost);
    if (outputBatch) {
      const oldQty = Number(outputBatch.quantity || 0);
      const weightedCost = money(
        (oldQty * money(outputBatch.costPrice) + runMaterialCost) /
          (oldQty + outputQuantity)
      );
      outputBatch = await tx.productBatch.update({
        where: { id: outputBatch.id },
        data: {
          quantity: { increment: outputQuantity },
          costPrice: weightedCost,
          manufacturedDate: outputBatch.manufacturedDate || finalManufacturedDate,
          expiryDate: outputBatch.expiryDate || finalExpiryDate,
          status: true,
        },
      });
    } else {
      outputBatch = await tx.productBatch.create({
        data: {
          companyId,
          productId: order.finishedProductId,
          warehouseId: order.warehouseId,
          storeId: order.storeId,
          batchNo,
          quantity: outputQuantity,
          costPrice: outputBatchCost,
          sellingPrice: order.finishedProduct.price,
          manufacturedDate: finalManufacturedDate,
          expiryDate: finalExpiryDate,
          status: true,
          createdById: userId,
        },
      });
    }

    const finishedProduct = await tx.product.findFirst({
      where: { id: order.finishedProductId, companyId },
    });
    if (!finishedProduct) throw httpError(409, "Finished product is missing");
    const oldFinishedQty = Number(finishedProduct.quantity || 0);
    const oldFinishedCost = money(finishedProduct.costPrice);
    const weightedProductCost = money(
      (oldFinishedQty * oldFinishedCost + runMaterialCost) /
        (oldFinishedQty + outputQuantity)
    );
    await tx.product.update({
      where: { id: finishedProduct.id },
      data: {
        quantity: { increment: outputQuantity },
        costPrice: weightedProductCost,
        warehouseId: order.warehouseId || finishedProduct.warehouseId,
        storeId: order.storeId || finishedProduct.storeId,
      },
    });
    await tx.stockMovement.create({
      data: {
        companyId,
        productId: order.finishedProductId,
        productBatchId: outputBatch.id,
        warehouseId: order.warehouseId,
        storeId: order.storeId,
        type: "MANUFACTURING_IN",
        quantity: outputQuantity,
        referenceNo: order.orderNo,
        note: `Manufacturing output from BOM ${order.bom.code} v${order.bom.version}, run ${sequence}`,
        createdById: userId,
      },
    });

    const cumulativeMaterialCost = money(
      Number(order.totalMaterialCost || 0) + runMaterialCost
    );
    const cumulativeOutputUnitCost = fourDecimals(
      cumulativeMaterialCost / targetCompletedQuantity
    );
    if (order.output) {
      await tx.manufacturingOutput.update({
        where: { id: order.output.id },
        data: {
          productBatchId: outputBatch.id,
          quantity: targetCompletedQuantity,
          unitCost: cumulativeOutputUnitCost,
          totalCost: cumulativeMaterialCost,
        },
      });
    } else {
      await tx.manufacturingOutput.create({
        data: {
          companyId,
          manufacturingOrderId: order.id,
          productId: order.finishedProductId,
          productBatchId: outputBatch.id,
          quantity: targetCompletedQuantity,
          unitCost: cumulativeOutputUnitCost,
          totalCost: cumulativeMaterialCost,
        },
      });
    }

    const nextStatus =
      targetCompletedQuantity === Number(order.plannedQuantity)
        ? "COMPLETED"
        : "IN_PROGRESS";
    await tx.manufacturingCompletion.create({
      data: {
        id: completionId,
        companyId,
        manufacturingOrderId: order.id,
        requestId,
        requestHash,
        sequence,
        quantity: outputQuantity,
        materialCost: runMaterialCost,
        unitCost: runUnitCost,
        productBatchId: outputBatch.id,
        outputBatchNo: batchNo,
        statusAfter: nextStatus,
        manufacturedDate: finalManufacturedDate,
        expiryDate: finalExpiryDate,
        outputBatchQuantityBefore,
        outputBatchCostBefore,
        finishedProductQuantityBefore: oldFinishedQty,
        finishedProductCostBefore: oldFinishedCost,
        outputBatchQuantityAfter: Number(outputBatch.quantity || 0),
        outputBatchCostAfter: money(outputBatch.costPrice),
        finishedProductQuantityAfter: oldFinishedQty + outputQuantity,
        finishedProductCostAfter: weightedProductCost,
        completedById: userId,
      },
    });
    if (materialUpdates.length) {
      await tx.manufacturingCompletionMaterial.createMany({
        data: materialUpdates.map((row) => ({
          companyId,
          manufacturingCompletionId: completionId,
          manufacturingMaterialId: row.material.id,
          quantity: row.quantity,
          unitCost: row.unitCost,
          totalCost: row.totalCost,
          batchQuantityAfter: Number(row.batch.quantity || 0) - row.quantity,
          batchCostAfter: money(row.batch.costPrice),
          productQuantityAfter: componentProductQuantityAfter.get(
            row.material.componentProductId
          ),
        })),
      });
    }

    if (runMaterialCost > 0) {
      const accounts = await accounting.ensureDefaultAccounts(tx, companyId, userId);
      const accountMap = new Map(
        accounts
          .filter((account) => account.systemKey)
          .map((account) => [account.systemKey, account])
      );
      await accounting.postSourceEntryTx(tx, {
        companyId,
        userId,
        sourceType: "MANUFACTURING",
        sourceId: completionId,
        entryDate: new Date(),
        description: `Manufacturing order ${order.orderNo}, run ${sequence}`,
        requestHash,
        lines: [
          makeAccountLine(accountMap, "INVENTORY", runMaterialCost, 0, `Finished goods ${order.finishedProduct.name}`),
          makeAccountLine(accountMap, "INVENTORY", 0, runMaterialCost, "Raw material consumption"),
        ],
      });
    }

    await tx.manufacturingOrder.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        completedQuantity: targetCompletedQuantity,
        outputBatchNo: batchNo,
        manufacturedDate: order.manufacturedDate || finalManufacturedDate,
        expiryDate: order.expiryDate || finalExpiryDate,
        totalMaterialCost: cumulativeMaterialCost,
        outputUnitCost: cumulativeOutputUnitCost,
        ...(nextStatus === "COMPLETED"
          ? {
              completeRequestId: requestId,
              completeRequestHash: requestHash,
              completedById: userId,
              completedAt: new Date(),
            }
          : {}),
      },
    });
    await addEvent(tx, {
      companyId,
      manufacturingOrderId: order.id,
      action: nextStatus === "COMPLETED" ? "COMPLETE" : "PARTIAL_COMPLETE",
      fromStatus: order.status,
      toStatus: nextStatus,
      actorId: userId,
      metadata: {
        sequence,
        outputQuantity,
        completedQuantity: targetCompletedQuantity,
        remainingQuantity: Number(order.plannedQuantity) - targetCompletedQuantity,
        outputBatchId: outputBatch.id,
        outputBatchNo: batchNo,
        runMaterialCost,
        runUnitCost,
        cumulativeMaterialCost,
        cumulativeOutputUnitCost,
        completionId,
        requestId,
      },
    });
    await audit(tx, {
      companyId,
      userId,
      action: nextStatus === "COMPLETED" ? "ORDER_COMPLETE" : "ORDER_PARTIAL_COMPLETE",
      entityType: "ManufacturingOrder",
      entityId: order.id,
      description:
        nextStatus === "COMPLETED"
          ? `Completed manufacturing order ${order.orderNo}`
          : `Posted partial manufacturing run ${sequence} for ${order.orderNo}`,
      metadata: {
        completionId,
        sequence,
        finishedProductId: order.finishedProductId,
        outputBatchId: outputBatch.id,
        outputQuantity,
        completedQuantity: targetCompletedQuantity,
        remainingQuantity: Number(order.plannedQuantity) - targetCompletedQuantity,
        runMaterialCost,
        cumulativeMaterialCost,
        requestId,
      },
    });
    const completed = await tx.manufacturingOrder.findUnique({
      where: { id: order.id },
      include: orderInclude,
    });
    return { order: serializeOrder(completed), duplicate: false };
  });
};

const reverseCompletion = async ({
  companyId,
  userId,
  id,
  completionId,
  payload = {},
}) => {
  const requestId = normalizeRequestId(payload.requestId, "Reversal requestId");
  const reason = normalizeText(payload.reason, 2000, "Reversal reason", {
    required: true,
  });
  const requestHash = hashPayload({ id, completionId, requestId, reason });

  return runSerializable(async (tx) => {
    const duplicate = await tx.manufacturingCompletion.findFirst({
      where: { companyId, reversalRequestId: requestId },
      select: {
        id: true,
        manufacturingOrderId: true,
        reversalRequestHash: true,
      },
    });
    if (duplicate) {
      if (
        duplicate.id !== completionId ||
        duplicate.manufacturingOrderId !== id ||
        duplicate.reversalRequestHash !== requestHash
      ) {
        throw httpError(409, "This reversal request ID was already used with different data");
      }
      const duplicateOrder = await tx.manufacturingOrder.findFirst({
        where: { id, companyId },
        include: orderInclude,
      });
      if (!duplicateOrder) throw httpError(409, "Reversed manufacturing history is missing");
      return { order: serializeOrder(duplicateOrder), duplicate: true };
    }

    const order = await tx.manufacturingOrder.findFirst({
      where: { id, companyId },
      include: orderInclude,
    });
    if (!order) throw httpError(404, "Manufacturing order not found");
    if (!["IN_PROGRESS", "COMPLETED"].includes(order.status)) {
      throw httpError(409, "This manufacturing order has no posted production to reverse");
    }
    if (!order.output) throw httpError(409, "Manufacturing output history is missing");

    const completion = (order.completions || []).find((row) => row.id === completionId);
    if (!completion) throw httpError(404, "Manufacturing production run not found");
    const latestCompletion = [...(order.completions || [])].sort(
      (left, right) => Number(right.sequence || 0) - Number(left.sequence || 0)
    )[0];
    if (latestCompletion?.id !== completion.id) {
      throw httpError(409, "Only the latest recorded production run can be reversed");
    }
    if (completion.reversedAt) {
      throw httpError(409, "The latest production run is already reversed");
    }

    await assertNoOpenStockCount(tx, companyId, order);
    const completedAt = new Date(completion.completedAt);
    const outputQuantity = Number(completion.quantity || 0);
    const runMaterialCost = money(completion.materialCost);
    const outputBatch = await tx.productBatch.findFirst({
      where: {
        id: completion.productBatchId,
        companyId,
        productId: order.finishedProductId,
        status: true,
        ...locationWhere(order),
      },
    });
    if (!outputBatch) throw httpError(409, "The manufacturing output batch is missing or inactive");
    if (Number(outputBatch.quantity || 0) < outputQuantity) {
      throw httpError(409, "Produced stock has already been consumed, transferred, or adjusted");
    }

    const finishedProduct = await tx.product.findFirst({
      where: { id: order.finishedProductId, companyId },
    });
    if (!finishedProduct) throw httpError(409, "Finished product is missing");
    if (Number(finishedProduct.quantity || 0) < outputQuantity) {
      throw httpError(409, "Finished-product aggregate stock is lower than the run output");
    }
    const hasOutputPostState = [
      completion.outputBatchQuantityAfter,
      completion.outputBatchCostAfter,
      completion.finishedProductQuantityAfter,
      completion.finishedProductCostAfter,
    ].every((value) => value != null);
    if (hasOutputPostState) {
      if (
        Number(outputBatch.quantity || 0) !== Number(completion.outputBatchQuantityAfter) ||
        money(outputBatch.costPrice) !== money(completion.outputBatchCostAfter)
      ) {
        throw httpError(409, "The output batch changed after this production run");
      }
      if (
        Number(finishedProduct.quantity || 0) !==
          Number(completion.finishedProductQuantityAfter) ||
        money(finishedProduct.costPrice) !== money(completion.finishedProductCostAfter)
      ) {
        throw httpError(409, "Finished-product stock or cost changed after this production run");
      }
    } else {
      if (changedAfter(outputBatch.updatedAt, completedAt)) {
        throw httpError(409, "The output batch changed after this production run");
      }
      if (changedAfter(finishedProduct.updatedAt, completedAt)) {
        throw httpError(409, "Finished-product stock or cost changed after this production run");
      }
    }

    const materialsById = new Map(
      (order.materials || []).map((material) => [material.id, material])
    );
    const materialRows = [];
    const restoredByProduct = new Map();
    for (const line of completion.materials || []) {
      const material = materialsById.get(line.manufacturingMaterialId);
      if (!material) throw httpError(409, "Production-run material history is incomplete");
      const quantity = Number(line.quantity || 0);
      if (Number(material.consumedQuantity || 0) < quantity) {
        throw httpError(409, "Cumulative material consumption is lower than the run history");
      }
      const batch = await tx.productBatch.findFirst({
        where: {
          id: material.productBatchId,
          companyId,
          productId: material.componentProductId,
          status: true,
          ...locationWhere(order),
        },
      });
      if (!batch) throw httpError(409, "A consumed component batch is missing or inactive");
      const hasMaterialPostState = [
        line.batchQuantityAfter,
        line.batchCostAfter,
        line.productQuantityAfter,
      ].every((value) => value != null);
      if (hasMaterialPostState) {
        if (
          Number(batch.quantity || 0) !== Number(line.batchQuantityAfter) ||
          money(batch.costPrice) !== money(line.batchCostAfter)
        ) {
          throw httpError(
            409,
            `Component batch ${batch.batchNo} changed after this production run`
          );
        }
      } else if (changedAfter(batch.updatedAt, completedAt)) {
        throw httpError(
          409,
          `Component batch ${batch.batchNo} changed after this production run`
        );
      }
      const nextConsumedQuantity = Number(material.consumedQuantity || 0) - quantity;
      const nextTotalCost = money(Number(material.totalCost || 0) - Number(line.totalCost || 0));
      if (nextTotalCost < -0.01) {
        throw httpError(409, "Cumulative material cost is lower than the run history");
      }
      materialRows.push({
        line,
        material,
        batch,
        quantity,
        nextConsumedQuantity,
        nextTotalCost: Math.max(0, nextTotalCost),
        nextUnitCost:
          nextConsumedQuantity > 0
            ? fourDecimals(Math.max(0, nextTotalCost) / nextConsumedQuantity)
            : 0,
        expectedProductQuantity:
          line.productQuantityAfter == null
            ? null
            : Number(line.productQuantityAfter),
      });
      restoredByProduct.set(
        material.componentProductId,
        (restoredByProduct.get(material.componentProductId) || 0) + quantity
      );
    }

    const componentProductState = new Map();
    for (const row of materialRows) {
      if (!componentProductState.has(row.material.componentProductId)) {
        const product = await tx.product.findFirst({
          where: {
            id: row.material.componentProductId,
            companyId,
            status: true,
          },
        });
        if (!product) throw httpError(409, "A consumed component product is missing or inactive");
        componentProductState.set(row.material.componentProductId, product);
      }
      const product = componentProductState.get(row.material.componentProductId);
      if (
        row.expectedProductQuantity != null &&
        Number(product.quantity || 0) !== row.expectedProductQuantity
      ) {
        throw httpError(409, "Component-product stock changed after this production run");
      }
      if (
        row.expectedProductQuantity == null &&
        changedAfter(product.updatedAt, completedAt)
      ) {
        throw httpError(409, "Component-product stock changed after this production run");
      }
    }

    const originalJournal = await tx.journalEntry.findFirst({
      where: {
        companyId,
        sourceType: "MANUFACTURING",
        sourceId: completion.id,
      },
      include: { lines: true },
    });
    if (runMaterialCost > 0 && !originalJournal) {
      throw httpError(409, "The production run accounting journal is missing");
    }
    if (originalJournal && originalJournal.status !== "POSTED") {
      throw httpError(409, "The production run accounting journal was already changed");
    }

    const nextCompletedQuantity = Number(order.completedQuantity || 0) - outputQuantity;
    const nextMaterialCost = money(Number(order.totalMaterialCost || 0) - runMaterialCost);
    if (nextCompletedQuantity < 0 || nextMaterialCost < -0.01) {
      throw httpError(409, "Manufacturing cumulative totals are inconsistent with run history");
    }
    const safeNextMaterialCost = Math.max(0, nextMaterialCost);
    const nextOutputUnitCost =
      nextCompletedQuantity > 0
        ? fourDecimals(safeNextMaterialCost / nextCompletedQuantity)
        : 0;
    const nextStatus = nextCompletedQuantity > 0 ? "IN_PROGRESS" : "RELEASED";
    const restoredOutputState = resolveReversalOutputState({
      completion,
      outputBatch,
      finishedProduct,
      outputQuantity,
      runMaterialCost,
    });

    const outputBatchUpdate = await tx.productBatch.updateMany({
      where: {
        id: outputBatch.id,
        companyId,
        quantity: { gte: outputQuantity },
        updatedAt: outputBatch.updatedAt,
      },
      data: {
        quantity: restoredOutputState.outputBatchQuantity,
        costPrice: restoredOutputState.outputBatchCost,
      },
    });
    if (outputBatchUpdate.count !== 1) {
      throw httpError(409, "The output batch changed during reversal");
    }
    const productUpdate = await tx.product.updateMany({
      where: {
        id: finishedProduct.id,
        companyId,
        quantity: { gte: outputQuantity },
        updatedAt: finishedProduct.updatedAt,
      },
      data: {
        quantity: restoredOutputState.finishedProductQuantity,
        costPrice: restoredOutputState.finishedProductCost,
      },
    });
    if (productUpdate.count !== 1) {
      throw httpError(409, "Finished-product stock changed during reversal");
    }
    await tx.stockMovement.create({
      data: {
        companyId,
        productId: order.finishedProductId,
        productBatchId: outputBatch.id,
        warehouseId: order.warehouseId,
        storeId: order.storeId,
        type: "MANUFACTURING_REVERSAL_OUT",
        quantity: outputQuantity,
        referenceNo: order.orderNo,
        note: `Reversal of manufacturing run ${completion.sequence}: ${reason}`,
        createdById: userId,
      },
    });

    for (const row of materialRows) {
      const batchUpdate = await tx.productBatch.updateMany({
        where: {
          id: row.batch.id,
          companyId,
          updatedAt: row.batch.updatedAt,
        },
        data: { quantity: { increment: row.quantity } },
      });
      if (batchUpdate.count !== 1) {
        throw httpError(409, `Component batch ${row.batch.batchNo} changed during reversal`);
      }
      const materialUpdate = await tx.manufacturingMaterial.updateMany({
        where: {
          id: row.material.id,
          companyId,
          manufacturingOrderId: order.id,
          consumedQuantity: { gte: row.quantity },
        },
        data: {
          consumedQuantity: row.nextConsumedQuantity,
          unitCost: row.nextUnitCost,
          totalCost: row.nextTotalCost,
        },
      });
      if (materialUpdate.count !== 1) {
        throw httpError(409, "Material consumption changed during reversal");
      }
      await tx.stockMovement.create({
        data: {
          companyId,
          productId: row.material.componentProductId,
          productBatchId: row.batch.id,
          warehouseId: order.warehouseId,
          storeId: order.storeId,
          type: "MANUFACTURING_REVERSAL_IN",
          quantity: row.quantity,
          referenceNo: order.orderNo,
          note: `Material restoration from reversed manufacturing run ${completion.sequence}`,
          createdById: userId,
        },
      });
    }

    for (const [productId, quantity] of restoredByProduct.entries()) {
      const expectedQuantity = materialRows.find(
        (row) => row.material.componentProductId === productId
      )?.expectedProductQuantity;
      const restored = await tx.product.updateMany({
        where: {
          id: productId,
          companyId,
          ...(expectedQuantity == null ? {} : { quantity: expectedQuantity }),
        },
        data: { quantity: { increment: quantity } },
      });
      if (restored.count !== 1) {
        throw httpError(409, "A component product is missing during reversal");
      }
    }

    if (nextCompletedQuantity > 0) {
      await tx.manufacturingOutput.update({
        where: { id: order.output.id },
        data: {
          quantity: nextCompletedQuantity,
          unitCost: nextOutputUnitCost,
          totalCost: safeNextMaterialCost,
        },
      });
    } else {
      await tx.manufacturingOutput.delete({ where: { id: order.output.id } });
    }

    if (originalJournal) {
      await accounting.postSourceEntryTx(tx, {
        companyId,
        userId,
        sourceType: "MANUFACTURING_REVERSAL",
        sourceId: completion.id,
        entryDate: new Date(),
        description: `Reversal of manufacturing order ${order.orderNo}, run ${completion.sequence}`,
        requestHash,
        lines: originalJournal.lines.map((line) => ({
          accountId: line.accountId,
          accountType: line.accountType,
          accountCode: line.accountCode,
          accountName: line.accountName,
          bankAccountId: line.bankAccountId,
          cashSessionId: line.cashSessionId,
          debit: money(line.credit),
          credit: money(line.debit),
          memo: `Reversal of ${originalJournal.entryNo}`,
        })),
      });
    }

    const reversedAt = new Date();
    const marked = await tx.manufacturingCompletion.updateMany({
      where: { id: completion.id, companyId, reversedAt: null },
      data: {
        reversalRequestId: requestId,
        reversalRequestHash: requestHash,
        reversalReason: reason,
        reversedById: userId,
        reversedAt,
      },
    });
    if (marked.count !== 1) {
      throw httpError(409, "The production run changed during reversal");
    }

    await tx.manufacturingOrder.update({
      where: { id: order.id },
      data: {
        status: nextStatus,
        completedQuantity: nextCompletedQuantity,
        totalMaterialCost: safeNextMaterialCost,
        outputUnitCost: nextOutputUnitCost,
        completeRequestId: null,
        completeRequestHash: null,
        completedById: null,
        completedAt: null,
        ...(nextCompletedQuantity === 0
          ? {
              outputBatchNo: null,
              manufacturedDate: null,
              expiryDate: null,
            }
          : {}),
      },
    });
    await addEvent(tx, {
      companyId,
      manufacturingOrderId: order.id,
      action: "REVERSE_COMPLETION",
      fromStatus: order.status,
      toStatus: nextStatus,
      actorId: userId,
      note: reason,
      metadata: {
        completionId: completion.id,
        sequence: completion.sequence,
        reversedOutputQuantity: outputQuantity,
        restoredMaterialCost: runMaterialCost,
        completedQuantity: nextCompletedQuantity,
        remainingQuantity: Number(order.plannedQuantity) - nextCompletedQuantity,
        requestId,
      },
    });
    await audit(tx, {
      companyId,
      userId,
      action: "ORDER_COMPLETION_REVERSE",
      entityType: "ManufacturingCompletion",
      entityId: completion.id,
      description: `Reversed manufacturing run ${completion.sequence} for ${order.orderNo}`,
      metadata: {
        manufacturingOrderId: order.id,
        sequence: completion.sequence,
        outputQuantity,
        runMaterialCost,
        nextCompletedQuantity,
        reason,
        requestId,
      },
    });

    const reversedOrder = await tx.manufacturingOrder.findUnique({
      where: { id: order.id },
      include: orderInclude,
    });
    return { order: serializeOrder(reversedOrder), duplicate: false };
  });
};

const cancelOrder = async ({ companyId, userId, id, payload = {} }) => {
  const cancellationNote = normalizeText(payload.cancellationNote, 2000, "Cancellation note", {
    required: true,
  });
  return runSerializable(async (tx) => {
    const existing = await tx.manufacturingOrder.findFirst({ where: { id, companyId } });
    if (!existing) throw httpError(404, "Manufacturing order not found");
    if (existing.status === "CANCELLED") {
      const duplicate = await tx.manufacturingOrder.findUnique({ where: { id }, include: orderInclude });
      return { order: serializeOrder(duplicate), duplicate: true };
    }
    if (existing.status === "IN_PROGRESS") {
      throw httpError(409, "Manufacturing orders with posted partial production cannot be cancelled");
    }
    if (!["DRAFT", "RELEASED"].includes(existing.status)) {
      throw httpError(409, "Completed manufacturing orders cannot be cancelled");
    }
    await tx.manufacturingOrder.update({
      where: { id },
      data: {
        status: "CANCELLED",
        cancellationNote,
        cancelledById: userId,
        cancelledAt: new Date(),
      },
    });
    await addEvent(tx, {
      companyId,
      manufacturingOrderId: id,
      action: "CANCEL",
      fromStatus: existing.status,
      toStatus: "CANCELLED",
      actorId: userId,
      note: cancellationNote,
    });
    await audit(tx, {
      companyId,
      userId,
      action: "ORDER_CANCEL",
      entityType: "ManufacturingOrder",
      entityId: id,
      description: `Cancelled manufacturing order ${existing.orderNo}`,
      metadata: { cancellationNote },
    });
    const order = await tx.manufacturingOrder.findUnique({ where: { id }, include: orderInclude });
    return { order: serializeOrder(order), duplicate: false };
  });
};

const deleteOrder = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const existing = await tx.manufacturingOrder.findFirst({ where: { id, companyId } });
    if (!existing) throw httpError(404, "Manufacturing order not found");
    if (existing.status !== "DRAFT") throw httpError(409, "Only draft manufacturing orders can be deleted");
    await tx.manufacturingOrder.delete({ where: { id } });
    await audit(tx, {
      companyId,
      userId,
      action: "ORDER_DELETE",
      entityType: "ManufacturingOrder",
      entityId: id,
      description: `Deleted draft manufacturing order ${existing.orderNo}`,
    });
    return { id };
  });

const getManufacturingExportRows = async ({ companyId, id }) => {
  const order = await prisma.manufacturingOrder.findFirst({
    where: { id, companyId },
    include: orderInclude,
  });
  if (!order) throw httpError(404, "Manufacturing order not found");
  if (order.materials.length > MAX_EXPORT_ROWS) {
    throw httpError(413, `Export is limited to ${MAX_EXPORT_ROWS.toLocaleString()} material rows`);
  }
  const serialized = serializeOrder(order);
  return {
    order: serialized,
    rows: serialized.materials.map((material) => ({
      orderNo: serialized.orderNo,
      status: serialized.status,
      bomCode: serialized.bom?.code || "",
      bomVersion: serialized.bom?.version || "",
      finishedProduct: serialized.finishedProduct?.name || "",
      plannedOutput: serialized.plannedQuantity,
      completedOutput: serialized.completedQuantity,
      location: serialized.warehouse?.name || serialized.store?.name || "",
      component: material.componentProduct?.name || "",
      sku: material.componentProduct?.sku || "",
      batchNo: material.productBatch?.batchNo || "",
      plannedQuantity: material.plannedQuantity,
      consumedQuantity: material.consumedQuantity,
      unitCost: material.unitCost,
      totalCost: material.totalCost,
      outputBatchNo: serialized.outputBatchNo || "",
    })),
  };
};

module.exports = {
  getManufacturingOptions,
  listBoms,
  getBom,
  createBom,
  updateBom,
  activateBom,
  archiveBom,
  deleteBom,
  listOrders,
  getOrder,
  createOrder,
  releaseOrder,
  replanMaterials,
  completeOrder,
  reverseCompletion,
  cancelOrder,
  deleteOrder,
  getManufacturingExportRows,
  componentRequirement,
  buildPartialMaterialPlan,
  buildRemainingMaterialPlan,
  sortFifoBatches,
  resolveReversalOutputState,
};
