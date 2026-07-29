"use strict";

const { createHash, randomUUID } = require("node:crypto");
const prisma = require("../../config/prisma");

const OPEN_STATUSES = ["DRAFT", "IN_PROGRESS", "SUBMITTED", "APPROVED"];
const EDITABLE_STATUSES = new Set(["DRAFT", "IN_PROGRESS"]);
const MAX_SNAPSHOT_ITEMS = 5000;
const MAX_EXPORT_ITEMS = 10000;

const createHttpError = (statusCode, message, extra = {}) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  Object.assign(error, extra);
  return error;
};

const normalizePage = (value, fallback = 1) =>
  Math.max(1, Number.parseInt(value, 10) || fallback);

const normalizeLimit = (value, fallback = 20, maximum = 100) =>
  Math.min(maximum, Math.max(1, Number.parseInt(value, 10) || fallback));

const normalizeRequestId = (value, label = "requestId") => {
  const requestId = String(value || "").trim();
  if (!/^[A-Za-z0-9:_-]{8,120}$/.test(requestId)) {
    throw createHttpError(
      400,
      `${label} must contain 8-120 letters, numbers, colons, underscores or hyphens`
    );
  }
  return requestId;
};

const normalizeText = (value, maximum, label, { required = false } = {}) => {
  const text = String(value || "").trim();
  if (required && !text) throw createHttpError(400, `${label} is required`);
  if (text.length > maximum) {
    throw createHttpError(400, `${label} must be ${maximum} characters or fewer`);
  }
  return text || null;
};

const normalizeNonNegativeInteger = (value, label = "Quantity") => {
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > 1_000_000_000) {
    throw createHttpError(400, `${label} must be a non-negative whole number`);
  }
  return parsed;
};

const money = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const hashPayload = (value) =>
  createHash("sha256").update(JSON.stringify(value)).digest("hex");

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
  throw createHttpError(409, "Stock count transaction could not be serialized");
};

const actorSelect = {
  id: true,
  fullName: true,
  email: true,
  roleType: true,
};

const itemInclude = {
  product: {
    select: {
      id: true,
      name: true,
      sku: true,
      itemCode: true,
      costPrice: true,
      price: true,
      category: { select: { id: true, name: true } },
      brand: { select: { id: true, name: true } },
      unit: { select: { id: true, name: true, shortName: true } },
    },
  },
  productBatch: {
    select: {
      id: true,
      batchNo: true,
      quantity: true,
      costPrice: true,
      sellingPrice: true,
      warehouseId: true,
      storeId: true,
      expiryDate: true,
      status: true,
      updatedAt: true,
    },
  },
  countedBy: { select: actorSelect },
};

const sessionInclude = {
  warehouse: { select: { id: true, name: true, status: true } },
  store: { select: { id: true, name: true, status: true } },
  createdBy: { select: actorSelect },
  startedBy: { select: actorSelect },
  submittedBy: { select: actorSelect },
  approvedBy: { select: actorSelect },
  postedBy: { select: actorSelect },
};

const eventInclude = {
  actor: { select: actorSelect },
};

const serializeItem = (item) => ({
  ...item,
  systemQuantity: Number(item.systemQuantity || 0),
  countedQuantity:
    item.countedQuantity === null || item.countedQuantity === undefined
      ? null
      : Number(item.countedQuantity),
  varianceQuantity: Number(item.varianceQuantity || 0),
  unitCost: Number(item.unitCost || 0),
  varianceValue: Number(item.varianceValue || 0),
  product: item.product
    ? {
        ...item.product,
        costPrice: Number(item.product.costPrice || 0),
        price: Number(item.product.price || 0),
      }
    : null,
  productBatch: item.productBatch
    ? {
        ...item.productBatch,
        quantity: Number(item.productBatch.quantity || 0),
        costPrice: Number(item.productBatch.costPrice || 0),
        sellingPrice:
          item.productBatch.sellingPrice == null
            ? null
            : Number(item.productBatch.sellingPrice),
      }
    : null,
});

const serializeSession = (session) => ({
  ...session,
  locationType: session.warehouseId ? "WAREHOUSE" : "STORE",
  location: session.warehouse || session.store || null,
});

const getLocationInput = (payload = {}) => {
  const warehouseId = String(payload.warehouseId || "").trim() || null;
  const storeId = String(payload.storeId || "").trim() || null;
  if ((warehouseId && storeId) || (!warehouseId && !storeId)) {
    throw createHttpError(400, "Select exactly one warehouse or store");
  }
  return { warehouseId, storeId };
};

const locationWhere = (session) =>
  session.warehouseId
    ? { warehouseId: session.warehouseId }
    : { storeId: session.storeId };

const validateLocation = async (tx, companyId, { warehouseId, storeId }) => {
  if (warehouseId) {
    const warehouse = await tx.warehouse.findFirst({
      where: { id: warehouseId, companyId, status: true },
      select: { id: true, name: true },
    });
    if (!warehouse) throw createHttpError(404, "Active warehouse not found");
    return { warehouse, store: null };
  }

  const store = await tx.store.findFirst({
    where: { id: storeId, companyId, status: true },
    select: { id: true, name: true },
  });
  if (!store) throw createHttpError(404, "Active store not found");
  return { warehouse: null, store };
};

const makeCountNo = () => {
  const date = new Date().toISOString().slice(0, 10).replaceAll("-", "");
  return `SC-${date}-${randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`;
};

const addEvent = (tx, {
  companyId,
  stockCountId,
  action,
  fromStatus = null,
  toStatus = null,
  actorId = null,
  note = null,
  metadata = {},
}) =>
  tx.stockCountEvent.create({
    data: {
      companyId,
      stockCountId,
      action,
      fromStatus,
      toStatus,
      actorId,
      note,
      metadata,
    },
  });

const ensureSession = async (tx, companyId, id, include = {}) => {
  const session = await tx.stockCount.findFirst({
    where: { id, companyId },
    include,
  });
  if (!session) throw createHttpError(404, "Physical stock count not found");
  return session;
};

const ensureEditable = (session) => {
  if (!EDITABLE_STATUSES.has(session.status)) {
    throw createHttpError(
      409,
      "Only draft or in-progress stock counts can be edited"
    );
  }
};

const ensureInProgress = async (tx, session, actorId, note = null) => {
  if (session.status !== "DRAFT") return session;
  const startedAt = new Date();
  const updated = await tx.stockCount.update({
    where: { id: session.id },
    data: {
      status: "IN_PROGRESS",
      startedAt,
      startedById: actorId,
    },
  });
  await addEvent(tx, {
    companyId: session.companyId,
    stockCountId: session.id,
    action: "START",
    fromStatus: "DRAFT",
    toStatus: "IN_PROGRESS",
    actorId,
    note,
  });
  return updated;
};

const calculateSummary = async (db, companyId, stockCountId) => {
  const items = await db.stockCountItem.findMany({
    where: { companyId, stockCountId },
    select: {
      systemQuantity: true,
      countedQuantity: true,
      varianceQuantity: true,
      unitCost: true,
      varianceValue: true,
    },
  });

  return items.reduce(
    (summary, item) => {
      const system = Number(item.systemQuantity || 0);
      const counted =
        item.countedQuantity == null ? null : Number(item.countedQuantity);
      const variance = Number(item.varianceQuantity || 0);
      const unitCost = Number(item.unitCost || 0);

      summary.totalItems += 1;
      summary.systemQuantity += system;
      summary.systemValue = money(summary.systemValue + system * unitCost);
      if (counted == null) {
        summary.uncountedItems += 1;
      } else {
        summary.countedItems += 1;
        summary.countedQuantity += counted;
        summary.countedValue = money(summary.countedValue + counted * unitCost);
        if (variance === 0) summary.matchedItems += 1;
        if (variance > 0) {
          summary.excessItems += 1;
          summary.excessQuantity += variance;
        }
        if (variance < 0) {
          summary.shortageItems += 1;
          summary.shortageQuantity += Math.abs(variance);
        }
      }
      summary.varianceQuantity += variance;
      summary.varianceValue = money(
        summary.varianceValue + Number(item.varianceValue || 0)
      );
      return summary;
    },
    {
      totalItems: 0,
      countedItems: 0,
      uncountedItems: 0,
      matchedItems: 0,
      excessItems: 0,
      shortageItems: 0,
      systemQuantity: 0,
      countedQuantity: 0,
      excessQuantity: 0,
      shortageQuantity: 0,
      varianceQuantity: 0,
      systemValue: 0,
      countedValue: 0,
      varianceValue: 0,
    }
  );
};

const getStockCountOptions = async ({ companyId }) => {
  const [warehouses, stores, products] = await Promise.all([
    prisma.warehouse.findMany({
      where: { companyId, status: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.store.findMany({
      where: { companyId, status: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.product.findMany({
      where: { companyId, status: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, sku: true, itemCode: true },
    }),
  ]);
  return { warehouses, stores, products };
};

const listStockCounts = async ({ companyId, query = {} }) => {
  const page = normalizePage(query.page);
  const limit = normalizeLimit(query.limit, 20, 100);
  const search = String(query.search || "").trim();
  const status = String(query.status || "").trim().toUpperCase();
  const warehouseId = String(query.warehouseId || "").trim();
  const storeId = String(query.storeId || "").trim();

  const where = {
    companyId,
    ...(status && status !== "ALL" && { status }),
    ...(warehouseId && warehouseId !== "all" && { warehouseId }),
    ...(storeId && storeId !== "all" && { storeId }),
    ...(search && {
      OR: [
        { countNo: { contains: search, mode: "insensitive" } },
        { notes: { contains: search, mode: "insensitive" } },
        { warehouse: { is: { name: { contains: search, mode: "insensitive" } } } },
        { store: { is: { name: { contains: search, mode: "insensitive" } } } },
      ],
    }),
  };

  const [sessions, total, statusGroups] = await Promise.all([
    prisma.stockCount.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: [{ createdAt: "desc" }],
      include: {
        ...sessionInclude,
        _count: { select: { items: true } },
      },
    }),
    prisma.stockCount.count({ where }),
    prisma.stockCount.groupBy({
      by: ["status"],
      where: { companyId },
      _count: { _all: true },
    }),
  ]);

  const ids = sessions.map((session) => session.id);
  const aggregates = ids.length
    ? await prisma.stockCountItem.groupBy({
        by: ["stockCountId"],
        where: { companyId, stockCountId: { in: ids } },
        _sum: {
          systemQuantity: true,
          countedQuantity: true,
          varianceQuantity: true,
          varianceValue: true,
        },
      })
    : [];
  const aggregateById = new Map(aggregates.map((row) => [row.stockCountId, row]));

  const globalVariance = await prisma.stockCountItem.aggregate({
    where: {
      companyId,
      stockCount: { is: { companyId, status: { not: "CANCELLED" } } },
    },
    _sum: { varianceValue: true },
  });

  const statusSummary = statusGroups.reduce(
    (result, row) => {
      result[row.status] = Number(row._count?._all || 0);
      result.total += Number(row._count?._all || 0);
      return result;
    },
    {
      total: 0,
      DRAFT: 0,
      IN_PROGRESS: 0,
      SUBMITTED: 0,
      APPROVED: 0,
      POSTED: 0,
      CANCELLED: 0,
    }
  );

  return {
    stockCounts: sessions.map((session) => {
      const aggregate = aggregateById.get(session.id)?._sum || {};
      return {
        ...serializeSession(session),
        itemCount: Number(session._count?.items || 0),
        systemQuantity: Number(aggregate.systemQuantity || 0),
        countedQuantity: Number(aggregate.countedQuantity || 0),
        varianceQuantity: Number(aggregate.varianceQuantity || 0),
        varianceValue: Number(aggregate.varianceValue || 0),
      };
    }),
    summary: {
      ...statusSummary,
      active:
        statusSummary.DRAFT +
        statusSummary.IN_PROGRESS +
        statusSummary.SUBMITTED +
        statusSummary.APPROVED,
      varianceValue: Number(globalVariance._sum?.varianceValue || 0),
    },
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
};

const getStockCount = async ({ companyId, id, query = {}, allItems = false }) => {
  const session = await prisma.stockCount.findFirst({
    where: { id, companyId },
    include: {
      ...sessionInclude,
      events: {
        include: eventInclude,
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!session) throw createHttpError(404, "Physical stock count not found");

  const itemPage = normalizePage(query.itemPage);
  const itemLimit = allItems
    ? MAX_EXPORT_ITEMS
    : normalizeLimit(query.itemLimit, 50, 200);
  const itemSearch = String(query.itemSearch || "").trim();
  const varianceOnly = String(query.varianceOnly || "").toLowerCase() === "true";
  const uncountedOnly = String(query.uncountedOnly || "").toLowerCase() === "true";

  const itemWhere = {
    companyId,
    stockCountId: id,
    ...(varianceOnly && { varianceQuantity: { not: 0 } }),
    ...(uncountedOnly && { countedQuantity: null }),
    ...(itemSearch && {
      OR: [
        { batchNo: { contains: itemSearch, mode: "insensitive" } },
        { reason: { contains: itemSearch, mode: "insensitive" } },
        { product: { is: { name: { contains: itemSearch, mode: "insensitive" } } } },
        { product: { is: { sku: { contains: itemSearch, mode: "insensitive" } } } },
        { product: { is: { itemCode: { contains: itemSearch, mode: "insensitive" } } } },
      ],
    }),
  };

  const [items, itemTotal, summary] = await Promise.all([
    prisma.stockCountItem.findMany({
      where: itemWhere,
      skip: allItems ? 0 : (itemPage - 1) * itemLimit,
      take: itemLimit,
      orderBy: [{ product: { name: "asc" } }, { batchNo: "asc" }],
      include: itemInclude,
    }),
    prisma.stockCountItem.count({ where: itemWhere }),
    calculateSummary(prisma, companyId, id),
  ]);

  if (allItems && itemTotal > MAX_EXPORT_ITEMS) {
    throw createHttpError(
      413,
      `Stock-count export is limited to ${MAX_EXPORT_ITEMS.toLocaleString()} items`
    );
  }

  return {
    stockCount: serializeSession(session),
    items: items.map(serializeItem),
    summary,
    itemPagination: {
      total: itemTotal,
      page: allItems ? 1 : itemPage,
      limit: itemLimit,
      totalPages: allItems ? 1 : Math.max(1, Math.ceil(itemTotal / itemLimit)),
    },
  };
};

const createStockCount = async ({ companyId, userId, payload = {} }) => {
  const location = getLocationInput(payload);
  const notes = normalizeText(payload.notes, 2000, "Notes");
  const createRequestId = normalizeRequestId(payload.requestId, "requestId");
  const createRequestHash = hashPayload({ ...location, notes });

  const work = async (tx) => {
    const duplicate = await tx.stockCount.findFirst({
      where: { companyId, createRequestId },
      include: sessionInclude,
    });
    if (duplicate) {
      if (duplicate.createRequestHash !== createRequestHash) {
        throw createHttpError(
          409,
          "This requestId was already used for a different stock count"
        );
      }
      return { stockCount: serializeSession(duplicate), duplicate: true };
    }

    await validateLocation(tx, companyId, location);

    const openCount = await tx.stockCount.findFirst({
      where: {
        companyId,
        ...location,
        status: { in: OPEN_STATUSES },
      },
      select: { id: true, countNo: true, status: true },
    });
    if (openCount) {
      throw createHttpError(
        409,
        `${openCount.countNo} is already ${openCount.status.toLowerCase().replaceAll("_", " ")} for this location`
      );
    }

    const batchWhere = {
      companyId,
      status: true,
      ...location,
      product: { is: { status: true } },
    };
    const batchCount = await tx.productBatch.count({ where: batchWhere });
    if (batchCount > MAX_SNAPSHOT_ITEMS) {
      throw createHttpError(
        413,
        `A physical count can snapshot at most ${MAX_SNAPSHOT_ITEMS.toLocaleString()} active batches`
      );
    }

    const batches = await tx.productBatch.findMany({
      where: batchWhere,
      orderBy: [{ product: { name: "asc" } }, { batchNo: "asc" }],
      select: {
        id: true,
        productId: true,
        batchNo: true,
        quantity: true,
        costPrice: true,
        updatedAt: true,
      },
    });

    const stockCount = await tx.stockCount.create({
      data: {
        companyId,
        ...location,
        countNo: makeCountNo(),
        status: "DRAFT",
        notes,
        snapshotAt: new Date(),
        createdById: userId,
        createRequestId,
        createRequestHash,
      },
      include: sessionInclude,
    });

    if (batches.length) {
      await tx.stockCountItem.createMany({
        data: batches.map((batch) => ({
          companyId,
          stockCountId: stockCount.id,
          productId: batch.productId,
          productBatchId: batch.id,
          lineKey: `BATCH:${batch.id}`,
          batchNo: batch.batchNo,
          systemQuantity: Number(batch.quantity || 0),
          countedQuantity: null,
          varianceQuantity: 0,
          unitCost: Number(batch.costPrice || 0),
          varianceValue: 0,
          snapshotBatchUpdatedAt: batch.updatedAt,
        })),
      });
    }

    await addEvent(tx, {
      companyId,
      stockCountId: stockCount.id,
      action: "CREATE",
      toStatus: "DRAFT",
      actorId: userId,
      note: notes,
      metadata: { snapshotItems: batches.length, ...location },
    });

    return { stockCount: serializeSession(stockCount), duplicate: false };
  };

  try {
    return await runSerializable(work);
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.stockCount.findFirst({
        where: { companyId, createRequestId },
        include: sessionInclude,
      });
      if (duplicate && duplicate.createRequestHash === createRequestHash) {
        return { stockCount: serializeSession(duplicate), duplicate: true };
      }
      if (duplicate) {
        throw createHttpError(
          409,
          "This requestId was already used for a different stock count"
        );
      }
      const openCount = await prisma.stockCount.findFirst({
        where: { companyId, ...location, status: { in: OPEN_STATUSES } },
        select: { countNo: true, status: true },
      });
      if (openCount) {
        throw createHttpError(
          409,
          `${openCount.countNo} is already ${openCount.status.toLowerCase().replaceAll("_", " ")} for this location`
        );
      }
    }
    throw error;
  }
};

const startStockCount = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const session = await ensureSession(tx, companyId, id);
    if (session.status === "IN_PROGRESS") return { stockCount: session, duplicate: true };
    if (session.status !== "DRAFT") {
      throw createHttpError(409, "Only a draft stock count can be started");
    }
    const stockCount = await ensureInProgress(tx, session, userId);
    return { stockCount, duplicate: false };
  });

const addStockCountItem = async ({ companyId, userId, id, payload = {} }) =>
  runSerializable(async (tx) => {
    let session = await ensureSession(tx, companyId, id);
    ensureEditable(session);

    const productId = String(payload.productId || "").trim();
    const productBatchId = String(payload.productBatchId || "").trim() || null;
    const countedQuantity = normalizeNonNegativeInteger(
      payload.countedQuantity,
      "Counted quantity"
    );
    const reason = normalizeText(payload.reason, 500, "Variance reason");
    const note = normalizeText(payload.note, 1000, "Item note");

    const product = await tx.product.findFirst({
      where: { id: productId, companyId, status: true },
      select: { id: true, name: true, sku: true, costPrice: true },
    });
    if (!product) throw createHttpError(404, "Active product not found");

    let batch = null;
    let batchNo = normalizeText(payload.batchNo, 120, "Batch number");
    let systemQuantity = 0;
    let unitCost = Number(product.costPrice || 0);
    let snapshotBatchUpdatedAt = null;

    if (productBatchId) {
      batch = await tx.productBatch.findFirst({
        where: {
          id: productBatchId,
          companyId,
          productId,
          status: true,
          ...locationWhere(session),
        },
      });
      if (!batch) {
        throw createHttpError(404, "Active product batch was not found at this count location");
      }
      if (new Date(batch.createdAt).getTime() > new Date(session.snapshotAt).getTime()) {
        throw createHttpError(
          409,
          "This batch was created after the count snapshot. Restart the count to include concurrent stock changes"
        );
      }
      batchNo = batch.batchNo;
      systemQuantity = Number(batch.quantity || 0);
      unitCost = Number(batch.costPrice || 0);
      snapshotBatchUpdatedAt = batch.updatedAt;
    } else {
      batchNo = normalizeText(batchNo, 120, "Batch number", { required: true });
      const existingBatch = await tx.productBatch.findFirst({
        where: {
          companyId,
          productId,
          batchNo: { equals: batchNo, mode: "insensitive" },
          status: true,
          ...locationWhere(session),
        },
      });
      if (existingBatch) {
        throw createHttpError(
          409,
          "This batch already exists. Select the existing batch instead of adding an unexpected item"
        );
      }
    }

    const lineKey = batch
      ? `BATCH:${batch.id}`
      : `NEW:${productId}:${String(batchNo).toLowerCase()}`;
    const existingItem = await tx.stockCountItem.findFirst({
      where: { stockCountId: id, lineKey },
      select: { id: true },
    });
    if (existingItem) throw createHttpError(409, "This product batch is already in the count");

    session = await ensureInProgress(tx, session, userId, "Unexpected count item added");
    const varianceQuantity = countedQuantity - systemQuantity;
    const varianceValue = money(varianceQuantity * unitCost);

    const item = await tx.stockCountItem.create({
      data: {
        companyId,
        stockCountId: id,
        productId,
        productBatchId: batch?.id || null,
        lineKey,
        batchNo,
        systemQuantity,
        countedQuantity,
        varianceQuantity,
        unitCost,
        varianceValue,
        reason,
        note,
        snapshotBatchUpdatedAt,
        countedById: userId,
        countedAt: new Date(),
      },
      include: itemInclude,
    });

    await addEvent(tx, {
      companyId,
      stockCountId: id,
      action: "ADD_ITEM",
      actorId: userId,
      note,
      metadata: {
        productId,
        productBatchId: batch?.id || null,
        lineKey,
        batchNo,
        systemQuantity,
        countedQuantity,
        varianceQuantity,
      },
    });

    return serializeItem(item);
  });

const updateStockCountItem = async ({ companyId, userId, id, itemId, payload = {} }) =>
  runSerializable(async (tx) => {
    let session = await ensureSession(tx, companyId, id);
    ensureEditable(session);

    const current = await tx.stockCountItem.findFirst({
      where: { id: itemId, companyId, stockCountId: id },
    });
    if (!current) throw createHttpError(404, "Stock count item not found");

    const countedQuantity = normalizeNonNegativeInteger(
      payload.countedQuantity,
      "Counted quantity"
    );
    const reason = normalizeText(payload.reason, 500, "Variance reason");
    const note = normalizeText(payload.note, 1000, "Item note");
    const varianceQuantity = countedQuantity - Number(current.systemQuantity || 0);
    const varianceValue = money(varianceQuantity * Number(current.unitCost || 0));

    session = await ensureInProgress(tx, session, userId, "Counting started");

    const item = await tx.stockCountItem.update({
      where: { id: itemId },
      data: {
        countedQuantity,
        varianceQuantity,
        varianceValue,
        reason,
        note,
        countedById: userId,
        countedAt: new Date(),
      },
      include: itemInclude,
    });

    return serializeItem(item);
  });

const scanStockCountItem = async ({ companyId, userId, id, payload = {} }) => {
  const code = normalizeText(payload.code, 160, "Scan code", { required: true });
  const increment = normalizeNonNegativeInteger(payload.increment ?? 1, "Scan increment");
  if (increment <= 0) throw createHttpError(400, "Scan increment must be at least 1");

  return runSerializable(async (tx) => {
    let session = await ensureSession(tx, companyId, id);
    ensureEditable(session);

    const matches = await tx.stockCountItem.findMany({
      where: {
        companyId,
        stockCountId: id,
        OR: [
          { batchNo: { equals: code, mode: "insensitive" } },
          { product: { is: { sku: { equals: code, mode: "insensitive" } } } },
          { product: { is: { itemCode: { equals: code, mode: "insensitive" } } } },
        ],
      },
      take: 20,
      include: itemInclude,
    });

    if (matches.length > 1) {
      return {
        ambiguous: true,
        candidates: matches.map((item) => ({
          id: item.id,
          productId: item.productId,
          productName: item.product?.name,
          sku: item.product?.sku,
          batchNo: item.batchNo,
          systemQuantity: Number(item.systemQuantity || 0),
          countedQuantity:
            item.countedQuantity == null ? null : Number(item.countedQuantity),
        })),
      };
    }

    if (matches.length === 0) {
      const products = await tx.product.findMany({
        where: {
          companyId,
          status: true,
          OR: [
            { sku: { equals: code, mode: "insensitive" } },
            { itemCode: { equals: code, mode: "insensitive" } },
          ],
        },
        select: { id: true, name: true, sku: true, itemCode: true },
        take: 10,
      });
      return { notFound: true, products };
    }

    const current = matches[0];
    const countedQuantity = Number(current.countedQuantity || 0) + increment;
    const varianceQuantity = countedQuantity - Number(current.systemQuantity || 0);
    const varianceValue = money(varianceQuantity * Number(current.unitCost || 0));
    session = await ensureInProgress(tx, session, userId, "Barcode or SKU scan started");

    const item = await tx.stockCountItem.update({
      where: { id: current.id },
      data: {
        countedQuantity,
        varianceQuantity,
        varianceValue,
        countedById: userId,
        countedAt: new Date(),
      },
      include: itemInclude,
    });

    return { item: serializeItem(item), ambiguous: false, notFound: false };
  });
};

const submitStockCount = async ({ companyId, userId, id }) =>
  runSerializable(async (tx) => {
    const session = await ensureSession(tx, companyId, id);
    if (!EDITABLE_STATUSES.has(session.status)) {
      if (session.status === "SUBMITTED") return { stockCount: session, duplicate: true };
      throw createHttpError(409, "Only a draft or in-progress count can be submitted");
    }

    const [total, uncounted, missingReason] = await Promise.all([
      tx.stockCountItem.count({ where: { companyId, stockCountId: id } }),
      tx.stockCountItem.count({
        where: { companyId, stockCountId: id, countedQuantity: null },
      }),
      tx.stockCountItem.count({
        where: {
          companyId,
          stockCountId: id,
          varianceQuantity: { not: 0 },
          OR: [{ reason: null }, { reason: "" }],
        },
      }),
    ]);

    if (!total) throw createHttpError(409, "Add at least one item before submitting the count");
    if (uncounted) {
      throw createHttpError(409, `${uncounted} stock count item(s) are still uncounted`);
    }
    if (missingReason) {
      throw createHttpError(
        409,
        `${missingReason} variance item(s) need a reason before submission`
      );
    }

    const stockCount = await tx.stockCount.update({
      where: { id },
      data: {
        status: "SUBMITTED",
        submittedAt: new Date(),
        submittedById: userId,
      },
    });
    await addEvent(tx, {
      companyId,
      stockCountId: id,
      action: "SUBMIT",
      fromStatus: session.status,
      toStatus: "SUBMITTED",
      actorId: userId,
    });
    return { stockCount, duplicate: false };
  });

const approveStockCount = async ({ companyId, userId, id, payload = {} }) =>
  runSerializable(async (tx) => {
    const session = await ensureSession(tx, companyId, id);
    const reviewerNote = normalizeText(payload.reviewerNote, 2000, "Reviewer note");
    if (session.status === "APPROVED") return { stockCount: session, duplicate: true };
    if (session.status !== "SUBMITTED") {
      throw createHttpError(409, "Only a submitted stock count can be approved");
    }

    const stockCount = await tx.stockCount.update({
      where: { id },
      data: {
        status: "APPROVED",
        reviewerNote,
        approvedAt: new Date(),
        approvedById: userId,
      },
    });
    await addEvent(tx, {
      companyId,
      stockCountId: id,
      action: "APPROVE",
      fromStatus: "SUBMITTED",
      toStatus: "APPROVED",
      actorId: userId,
      note: reviewerNote,
    });
    return { stockCount, duplicate: false };
  });

const reopenStockCount = async ({ companyId, userId, id, payload = {} }) =>
  runSerializable(async (tx) => {
    const session = await ensureSession(tx, companyId, id);
    const reviewerNote = normalizeText(payload.reviewerNote, 2000, "Reviewer note", {
      required: true,
    });
    if (!new Set(["SUBMITTED", "APPROVED"]).has(session.status)) {
      throw createHttpError(409, "Only a submitted or approved count can be returned for correction");
    }

    const stockCount = await tx.stockCount.update({
      where: { id },
      data: {
        status: "IN_PROGRESS",
        reviewerNote,
        submittedAt: null,
        submittedById: null,
        approvedAt: null,
        approvedById: null,
      },
    });
    await addEvent(tx, {
      companyId,
      stockCountId: id,
      action: "REOPEN",
      fromStatus: session.status,
      toStatus: "IN_PROGRESS",
      actorId: userId,
      note: reviewerNote,
    });
    return { stockCount };
  });

const cancelStockCount = async ({ companyId, userId, id, payload = {} }) =>
  runSerializable(async (tx) => {
    const session = await ensureSession(tx, companyId, id);
    const note = normalizeText(payload.note, 2000, "Cancellation note", {
      required: true,
    });
    if (session.status === "CANCELLED") {
      return { stockCount: session, duplicate: true };
    }
    if (!EDITABLE_STATUSES.has(session.status)) {
      throw createHttpError(
        409,
        "Only a draft or in-progress stock count can be cancelled"
      );
    }

    const stockCount = await tx.stockCount.update({
      where: { id },
      data: { status: "CANCELLED", reviewerNote: note },
    });
    await addEvent(tx, {
      companyId,
      stockCountId: id,
      action: "CANCEL",
      fromStatus: session.status,
      toStatus: "CANCELLED",
      actorId: userId,
      note,
    });
    return { stockCount, duplicate: false };
  });

const postStockCount = async ({ companyId, userId, id, payload = {} }) => {
  const postRequestId = normalizeRequestId(payload.requestId, "requestId");
  const postRequestHash = hashPayload({ stockCountId: id, requestId: postRequestId });

  const work = async (tx) => {
    const session = await ensureSession(tx, companyId, id, {
      items: {
        include: {
          product: {
            select: { id: true, name: true, sku: true, price: true, status: true },
          },
        },
        orderBy: [{ product: { name: "asc" } }, { batchNo: "asc" }],
      },
    });

    if (session.status === "POSTED") {
      if (
        session.postRequestId === postRequestId &&
        session.postRequestHash === postRequestHash
      ) {
        return { stockCount: session, duplicate: true };
      }
      throw createHttpError(409, "This stock count has already been posted");
    }
    if (session.status !== "APPROVED") {
      throw createHttpError(409, "Only an approved stock count can be posted");
    }
    if (!session.items.length) throw createHttpError(409, "Stock count has no items");

    const invalidItem = session.items.find(
      (item) =>
        item.countedQuantity == null ||
        (Number(item.varianceQuantity || 0) !== 0 && !String(item.reason || "").trim())
    );
    if (invalidItem) {
      throw createHttpError(
        409,
        "Every item must be counted and every variance must have a reason"
      );
    }

    const currentBatches = await tx.productBatch.findMany({
      where: {
        companyId,
        status: true,
        ...locationWhere(session),
        product: { is: { status: true } },
      },
      select: {
        id: true,
        productId: true,
        batchNo: true,
        quantity: true,
        updatedAt: true,
      },
    });
    const currentById = new Map(currentBatches.map((batch) => [batch.id, batch]));
    const linkedBatchIds = new Set(
      session.items.map((item) => item.productBatchId).filter(Boolean)
    );
    const unexpectedCurrentBatches = currentBatches.filter(
      (batch) => !linkedBatchIds.has(batch.id)
    );
    if (unexpectedCurrentBatches.length) {
      throw createHttpError(
        409,
        `Stock changed after the count snapshot: ${unexpectedCurrentBatches.length} new active batch(es) were found. Reopen or recreate the count`
      );
    }

    const productDeltas = new Map();
    const adjustmentRows = [];
    const movementRows = [];
    const now = new Date();

    for (const item of session.items) {
      const counted = Number(item.countedQuantity || 0);
      const system = Number(item.systemQuantity || 0);
      const variance = counted - system;
      let batchId = item.productBatchId;

      if (batchId) {
        const current = currentById.get(batchId);
        if (!current) {
          throw createHttpError(
            409,
            `${item.product?.name || "Product"} batch ${item.batchNo} is no longer active at this location`
          );
        }
        const snapshotTime = item.snapshotBatchUpdatedAt
          ? new Date(item.snapshotBatchUpdatedAt).getTime()
          : null;
        if (
          Number(current.quantity || 0) !== system ||
          !snapshotTime ||
          new Date(current.updatedAt).getTime() !== snapshotTime
        ) {
          throw createHttpError(
            409,
            `${item.product?.name || "Product"} batch ${item.batchNo} changed after the count snapshot`
          );
        }

        if (variance !== 0) {
          const updated = await tx.productBatch.updateMany({
            where: {
              id: batchId,
              companyId,
              quantity: system,
              updatedAt: item.snapshotBatchUpdatedAt,
              status: true,
            },
            data: { quantity: counted },
          });
          if (updated.count !== 1) {
            throw createHttpError(
              409,
              `${item.product?.name || "Product"} batch ${item.batchNo} changed concurrently`
            );
          }
        }
      } else {
        if (system !== 0) {
          throw createHttpError(409, `Unlinked batch ${item.batchNo} has an invalid system quantity`);
        }
        const existing = await tx.productBatch.findFirst({
          where: {
            companyId,
            productId: item.productId,
            batchNo: { equals: item.batchNo, mode: "insensitive" },
            status: true,
            ...locationWhere(session),
          },
        });
        if (existing) {
          throw createHttpError(
            409,
            `${item.product?.name || "Product"} batch ${item.batchNo} was created after the snapshot`
          );
        }
        if (counted > 0) {
          const createdBatch = await tx.productBatch.create({
            data: {
              companyId,
              productId: item.productId,
              ...locationWhere(session),
              batchNo: item.batchNo,
              quantity: counted,
              costPrice: Number(item.unitCost || 0),
              sellingPrice: Number(item.product?.price || 0),
              status: true,
              createdById: userId,
            },
          });
          batchId = createdBatch.id;
          await tx.stockCountItem.update({
            where: { id: item.id },
            data: {
              productBatchId: batchId,
              snapshotBatchUpdatedAt: createdBatch.updatedAt,
            },
          });
        }
      }

      if (variance === 0) continue;
      productDeltas.set(
        item.productId,
        Number(productDeltas.get(item.productId) || 0) + variance
      );
      const direction = variance > 0 ? "INCREASE" : "DECREASE";
      const movementType = variance > 0 ? "ADJUSTMENT_IN" : "ADJUSTMENT_OUT";
      const absoluteQuantity = Math.abs(variance);
      const reason = `Physical stock count ${session.countNo}: ${item.reason}`;

      adjustmentRows.push({
        companyId,
        warehouseId: session.warehouseId,
        storeId: session.storeId,
        productId: item.productId,
        productBatchId: batchId,
        type: direction,
        quantity: absoluteQuantity,
        reason,
        date: now,
        createdById: userId,
      });
      movementRows.push({
        companyId,
        productId: item.productId,
        productBatchId: batchId,
        warehouseId: session.warehouseId,
        storeId: session.storeId,
        type: movementType,
        quantity: absoluteQuantity,
        referenceNo: session.countNo,
        note: reason,
        createdById: userId,
        createdAt: now,
      });
    }

    for (const [productId, delta] of productDeltas.entries()) {
      if (delta > 0) {
        const updated = await tx.product.updateMany({
          where: { id: productId, companyId, status: true },
          data: { quantity: { increment: delta } },
        });
        if (updated.count !== 1) {
          throw createHttpError(
            409,
            "The active product for this count item is no longer available"
          );
        }
      } else if (delta < 0) {
        const updated = await tx.product.updateMany({
          where: {
            id: productId,
            companyId,
            status: true,
            quantity: { gte: Math.abs(delta) },
          },
          data: { quantity: { decrement: Math.abs(delta) } },
        });
        if (updated.count !== 1) {
          throw createHttpError(
            409,
            "Aggregate product stock is inconsistent with the count variance"
          );
        }
      }
    }

    if (adjustmentRows.length) {
      await tx.stockAdjustment.createMany({ data: adjustmentRows });
      await tx.stockMovement.createMany({ data: movementRows });
    }

    const stockCount = await tx.stockCount.update({
      where: { id },
      data: {
        status: "POSTED",
        postedAt: now,
        postedById: userId,
        postRequestId,
        postRequestHash,
      },
    });

    await addEvent(tx, {
      companyId,
      stockCountId: id,
      action: "POST",
      fromStatus: "APPROVED",
      toStatus: "POSTED",
      actorId: userId,
      metadata: {
        requestId: postRequestId,
        adjustedItems: adjustmentRows.length,
        movementRows: movementRows.length,
        netQuantity: [...productDeltas.values()].reduce((sum, value) => sum + value, 0),
      },
    });

    await tx.auditLog.create({
      data: {
        companyId,
        userId,
        module: "Stock Count",
        action: "Post",
        status: "SUCCESS",
        entityType: "StockCount",
        entityId: id,
        description: `Physical stock count ${session.countNo} posted`,
        metadata: {
          requestId: postRequestId,
          adjustedItems: adjustmentRows.length,
          movementRows: movementRows.length,
        },
      },
    });

    return { stockCount, duplicate: false };
  };

  try {
    return await runSerializable(work);
  } catch (error) {
    if (error?.code === "P2002") {
      const session = await prisma.stockCount.findFirst({ where: { id, companyId } });
      if (
        session?.status === "POSTED" &&
        session.postRequestId === postRequestId &&
        session.postRequestHash === postRequestHash
      ) {
        return { stockCount: session, duplicate: true };
      }
      const reusedRequest = await prisma.stockCount.findFirst({
        where: { companyId, postRequestId },
        select: { id: true, countNo: true },
      });
      if (reusedRequest) {
        throw createHttpError(
          409,
          `This requestId was already used to post ${reusedRequest.countNo}`
        );
      }
    }
    throw error;
  }
};

module.exports = {
  MAX_EXPORT_ITEMS,
  getStockCountOptions,
  listStockCounts,
  getStockCount,
  createStockCount,
  startStockCount,
  addStockCountItem,
  updateStockCountItem,
  scanStockCountItem,
  submitStockCount,
  approveStockCount,
  reopenStockCount,
  cancelStockCount,
  postStockCount,
  serializeItem,
  serializeSession,
};
