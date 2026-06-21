const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");

const toNumber = (value) => Number(value || 0);
const toBool = (value) => value === true || value === "true" || value === "ACTIVE" || value === "Active" || value === "active" || value === "1";
const toDateOrNull = (value) => (value ? new Date(value) : null);

let tablesReady = false;

const ensurePromoTables = async () => {
  if (tablesReady) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Coupon" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "code" TEXT NOT NULL,
      "name" TEXT NOT NULL,
      "discountType" TEXT NOT NULL DEFAULT 'PERCENTAGE',
      "discountValue" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "minimumPurchase" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "maxDiscount" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "startDate" TIMESTAMP NULL,
      "expiryDate" TIMESTAMP NULL,
      "usageLimit" INTEGER NOT NULL DEFAULT 0,
      "usedCount" INTEGER NOT NULL DEFAULT 0,
      "status" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE ("companyId", "code")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "GiftCard" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "cardNo" TEXT NOT NULL,
      "holderName" TEXT NOT NULL,
      "initialBalance" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "balance" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "expiryDate" TIMESTAMP NULL,
      "status" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      UNIQUE ("companyId", "cardNo")
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "Discount" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT NOT NULL,
      "code" TEXT NULL,
      "name" TEXT NOT NULL,
      "discountType" TEXT NOT NULL DEFAULT 'PERCENTAGE',
      "discountValue" NUMERIC(12,2) NOT NULL DEFAULT 0,
      "appliesTo" TEXT NOT NULL DEFAULT 'ALL_PRODUCTS',
      "startDate" TIMESTAMP NULL,
      "expiryDate" TIMESTAMP NULL,
      "status" BOOLEAN NOT NULL DEFAULT TRUE,
      "createdById" TEXT NULL,
      "createdAt" TIMESTAMP NOT NULL DEFAULT NOW(),
      "updatedAt" TIMESTAMP NOT NULL DEFAULT NOW()
    );
  `);

  tablesReady = true;
};

const normalizeRow = (row) => {
  if (!row) return row;

  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (value && typeof value === "object" && typeof value.toNumber === "function") {
        return [key, value.toNumber()];
      }

      if (
        [
          "discountValue",
          "minimumPurchase",
          "maxDiscount",
          "initialBalance",
          "balance",
        ].includes(key)
      ) {
        return [key, toNumber(value)];
      }

      return [key, value];
    })
  );
};

const getPagination = (page, limit, total) => ({
  total,
  page: Number(page),
  limit: Number(limit),
  totalPages: Math.max(1, Math.ceil(total / Number(limit))),
});

const buildWhere = ({ tableType, companyId, search, status }) => {
  const values = [companyId];
  const conditions = [`"companyId" = $1`];

  if (status !== undefined && status !== "" && status !== "all") {
    values.push(toBool(status));
    conditions.push(`"status" = $${values.length}`);
  }

  if (search) {
    values.push(`%${search}%`);
    const p = `$${values.length}`;

    if (tableType === "giftCards") {
      conditions.push(`("cardNo" ILIKE ${p} OR "holderName" ILIKE ${p})`);
    } else if (tableType === "discounts") {
      conditions.push(`("name" ILIKE ${p} OR COALESCE("code", '') ILIKE ${p})`);
    } else {
      conditions.push(`("code" ILIKE ${p} OR "name" ILIKE ${p})`);
    }
  }

  return {
    whereSql: conditions.join(" AND "),
    values,
  };
};

const createListHandler = ({ tableName, tableType, dataKey }) => async (req, res, next) => {
  try {
    await ensurePromoTables();

    const { search = "", status, page = 1, limit = 10 } = req.query;
    const safePage = Math.max(Number(page || 1), 1);
    const safeLimit = Math.max(Number(limit || 10), 1);
    const offset = (safePage - 1) * safeLimit;

    const { whereSql, values } = buildWhere({
      tableType,
      companyId: req.user.companyId,
      search: search.trim(),
      status,
    });

    const countParams = [...values];
    const countResult = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "${tableName}" WHERE ${whereSql}`,
      ...countParams
    );

    const listParams = [...values, safeLimit, offset];
    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "${tableName}" WHERE ${whereSql} ORDER BY "createdAt" DESC LIMIT $${values.length + 1} OFFSET $${values.length + 2}`,
      ...listParams
    );

    const total = Number(countResult?.[0]?.total || 0);
    const normalizedRows = rows.map(normalizeRow);

    return res.status(200).json({
      success: true,
      message: `${dataKey} fetched successfully`,
      data: {
        [dataKey]: normalizedRows,
        items: normalizedRows,
        pagination: getPagination(safePage, safeLimit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getCouponPayload = (body, req) => ({
  id: randomUUID(),
  companyId: req.user.companyId,
  code: String(body.code || "").trim().toUpperCase(),
  name: String(body.name || "").trim(),
  discountType: body.discountType || "PERCENTAGE",
  discountValue: toNumber(body.discountValue),
  minimumPurchase: toNumber(body.minimumPurchase),
  maxDiscount: toNumber(body.maxDiscount),
  startDate: toDateOrNull(body.startDate),
  expiryDate: toDateOrNull(body.expiryDate),
  usageLimit: Number(body.usageLimit || 0),
  usedCount: Number(body.usedCount || 0),
  status: body.status === undefined ? true : toBool(body.status),
  createdById: req.user.id,
});

const getGiftCardPayload = (body, req) => ({
  id: randomUUID(),
  companyId: req.user.companyId,
  cardNo: String(body.cardNo || body.code || "").trim().toUpperCase(),
  holderName: String(body.holderName || body.name || "").trim(),
  initialBalance: toNumber(body.initialBalance),
  balance: toNumber(body.balance || body.initialBalance),
  expiryDate: toDateOrNull(body.expiryDate),
  status: body.status === undefined ? true : toBool(body.status),
  createdById: req.user.id,
});

const getDiscountPayload = (body, req) => ({
  id: randomUUID(),
  companyId: req.user.companyId,
  code: body.code ? String(body.code).trim().toUpperCase() : null,
  name: String(body.name || "").trim(),
  discountType: body.discountType || "PERCENTAGE",
  discountValue: toNumber(body.discountValue),
  appliesTo: body.appliesTo || "ALL_PRODUCTS",
  startDate: toDateOrNull(body.startDate),
  expiryDate: toDateOrNull(body.expiryDate),
  status: body.status === undefined ? true : toBool(body.status),
  createdById: req.user.id,
});

const validateRequired = (res, payload, rules = []) => {
  for (const rule of rules) {
    if (!payload[rule]) {
      res.status(400).json({
        success: false,
        message: `${rule} is required`,
      });
      return false;
    }
  }

  return true;
};

const createCoupon = async (req, res, next) => {
  try {
    await ensurePromoTables();

    const payload = getCouponPayload(req.body, req);
    if (!validateRequired(res, payload, ["code", "name"])) return;

    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "Coupon" ("id", "companyId", "code", "name", "discountType", "discountValue", "minimumPurchase", "maxDiscount", "startDate", "expiryDate", "usageLimit", "usedCount", "status", "createdById")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
       RETURNING *`,
      payload.id,
      payload.companyId,
      payload.code,
      payload.name,
      payload.discountType,
      payload.discountValue,
      payload.minimumPurchase,
      payload.maxDiscount,
      payload.startDate,
      payload.expiryDate,
      payload.usageLimit,
      payload.usedCount,
      payload.status,
      payload.createdById
    );

    return res.status(201).json({
      success: true,
      message: "Coupon created successfully",
      data: { coupon: normalizeRow(rows[0]) },
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ success: false, message: "Coupon code already exists" });
    }
    next(error);
  }
};

const createGiftCard = async (req, res, next) => {
  try {
    await ensurePromoTables();

    const payload = getGiftCardPayload(req.body, req);
    if (!validateRequired(res, payload, ["cardNo", "holderName"])) return;

    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "GiftCard" ("id", "companyId", "cardNo", "holderName", "initialBalance", "balance", "expiryDate", "status", "createdById")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      payload.id,
      payload.companyId,
      payload.cardNo,
      payload.holderName,
      payload.initialBalance,
      payload.balance,
      payload.expiryDate,
      payload.status,
      payload.createdById
    );

    return res.status(201).json({
      success: true,
      message: "Gift card created successfully",
      data: { giftCard: normalizeRow(rows[0]) },
    });
  } catch (error) {
    if (error.code === "23505") {
      return res.status(409).json({ success: false, message: "Gift card number already exists" });
    }
    next(error);
  }
};

const createDiscount = async (req, res, next) => {
  try {
    await ensurePromoTables();

    const payload = getDiscountPayload(req.body, req);
    if (!validateRequired(res, payload, ["name"])) return;

    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "Discount" ("id", "companyId", "code", "name", "discountType", "discountValue", "appliesTo", "startDate", "expiryDate", "status", "createdById")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      payload.id,
      payload.companyId,
      payload.code,
      payload.name,
      payload.discountType,
      payload.discountValue,
      payload.appliesTo,
      payload.startDate,
      payload.expiryDate,
      payload.status,
      payload.createdById
    );

    return res.status(201).json({
      success: true,
      message: "Discount created successfully",
      data: { discount: normalizeRow(rows[0]) },
    });
  } catch (error) {
    next(error);
  }
};

const updateCoupon = async (req, res, next) => {
  try {
    await ensurePromoTables();

    const body = req.body;
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "Coupon"
       SET "code"=$1, "name"=$2, "discountType"=$3, "discountValue"=$4, "minimumPurchase"=$5, "maxDiscount"=$6, "startDate"=$7, "expiryDate"=$8, "usageLimit"=$9, "usedCount"=$10, "status"=$11, "updatedAt"=NOW()
       WHERE "id"=$12 AND "companyId"=$13
       RETURNING *`,
      String(body.code || "").trim().toUpperCase(),
      String(body.name || "").trim(),
      body.discountType || "PERCENTAGE",
      toNumber(body.discountValue),
      toNumber(body.minimumPurchase),
      toNumber(body.maxDiscount),
      toDateOrNull(body.startDate),
      toDateOrNull(body.expiryDate),
      Number(body.usageLimit || 0),
      Number(body.usedCount || 0),
      body.status === undefined ? true : toBool(body.status),
      req.params.id,
      req.user.companyId
    );

    if (!rows[0]) return res.status(404).json({ success: false, message: "Coupon not found" });
    return res.status(200).json({ success: true, message: "Coupon updated successfully", data: { coupon: normalizeRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateGiftCard = async (req, res, next) => {
  try {
    await ensurePromoTables();

    const body = req.body;
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "GiftCard"
       SET "cardNo"=$1, "holderName"=$2, "initialBalance"=$3, "balance"=$4, "expiryDate"=$5, "status"=$6, "updatedAt"=NOW()
       WHERE "id"=$7 AND "companyId"=$8
       RETURNING *`,
      String(body.cardNo || body.code || "").trim().toUpperCase(),
      String(body.holderName || body.name || "").trim(),
      toNumber(body.initialBalance),
      toNumber(body.balance || body.initialBalance),
      toDateOrNull(body.expiryDate),
      body.status === undefined ? true : toBool(body.status),
      req.params.id,
      req.user.companyId
    );

    if (!rows[0]) return res.status(404).json({ success: false, message: "Gift card not found" });
    return res.status(200).json({ success: true, message: "Gift card updated successfully", data: { giftCard: normalizeRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const updateDiscount = async (req, res, next) => {
  try {
    await ensurePromoTables();

    const body = req.body;
    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "Discount"
       SET "code"=$1, "name"=$2, "discountType"=$3, "discountValue"=$4, "appliesTo"=$5, "startDate"=$6, "expiryDate"=$7, "status"=$8, "updatedAt"=NOW()
       WHERE "id"=$9 AND "companyId"=$10
       RETURNING *`,
      body.code ? String(body.code).trim().toUpperCase() : null,
      String(body.name || "").trim(),
      body.discountType || "PERCENTAGE",
      toNumber(body.discountValue),
      body.appliesTo || "ALL_PRODUCTS",
      toDateOrNull(body.startDate),
      toDateOrNull(body.expiryDate),
      body.status === undefined ? true : toBool(body.status),
      req.params.id,
      req.user.companyId
    );

    if (!rows[0]) return res.status(404).json({ success: false, message: "Discount not found" });
    return res.status(200).json({ success: true, message: "Discount updated successfully", data: { discount: normalizeRow(rows[0]) } });
  } catch (error) {
    next(error);
  }
};

const createDeleteHandler = ({ tableName, label }) => async (req, res, next) => {
  try {
    await ensurePromoTables();

    const result = await prisma.$executeRawUnsafe(
      `DELETE FROM "${tableName}" WHERE "id"=$1 AND "companyId"=$2`,
      req.params.id,
      req.user.companyId
    );

    if (!result) {
      return res.status(404).json({ success: false, message: `${label} not found` });
    }

    return res.status(200).json({ success: true, message: `${label} deleted successfully` });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCoupons: createListHandler({ tableName: "Coupon", tableType: "coupons", dataKey: "coupons" }),
  createCoupon,
  updateCoupon,
  deleteCoupon: createDeleteHandler({ tableName: "Coupon", label: "Coupon" }),

  getGiftCards: createListHandler({ tableName: "GiftCard", tableType: "giftCards", dataKey: "giftCards" }),
  createGiftCard,
  updateGiftCard,
  deleteGiftCard: createDeleteHandler({ tableName: "GiftCard", label: "Gift card" }),

  getDiscounts: createListHandler({ tableName: "Discount", tableType: "discounts", dataKey: "discounts" }),
  createDiscount,
  updateDiscount,
  deleteDiscount: createDeleteHandler({ tableName: "Discount", label: "Discount" }),
};
