const { randomUUID } = require("crypto");

const prisma = require("../../config/prisma");

const DISCOUNT_TYPES = new Set(["PERCENTAGE", "FIXED"]);
const DISCOUNT_TARGETS = new Set(["ALL_PRODUCTS", "CATEGORY", "PRODUCT"]);

const makeHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const toBool = (value, fallback = true) => {
  if (value === undefined || value === null || value === "") return fallback;
  return value === true || ["true", "active", "1"].includes(String(value).toLowerCase());
};

const toMoney = (value, label, { allowZero = true } = {}) => {
  const number = Number(value ?? 0);
  if (!Number.isFinite(number) || number < 0 || (!allowZero && number === 0)) {
    throw makeHttpError(400, `${label} must be ${allowZero ? "zero or a positive" : "a positive"} number`);
  }
  return Number(number.toFixed(2));
};

const toWholeNumber = (value, label) => {
  const number = Number(value ?? 0);
  if (!Number.isInteger(number) || number < 0) {
    throw makeHttpError(400, `${label} must be zero or a positive whole number`);
  }
  return number;
};

const toDateOrNull = (value, label) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw makeHttpError(400, `${label} is invalid`);
  return date;
};

const validateDateRange = (startDate, expiryDate) => {
  if (startDate && expiryDate && startDate > expiryDate) {
    throw makeHttpError(400, "Expiry date must be on or after the start date");
  }
};

const normalizeDiscountType = (value) => {
  const type = String(value || "PERCENTAGE").trim().toUpperCase();
  if (!DISCOUNT_TYPES.has(type)) throw makeHttpError(400, "Invalid discount type");
  return type;
};

const validateDiscountValue = (type, value) => {
  const amount = toMoney(value, "Discount value");
  if (type === "PERCENTAGE" && amount > 100) {
    throw makeHttpError(400, "Percentage discount cannot exceed 100");
  }
  return amount;
};

const normalizeRow = (row) => {
  if (!row) return row;
  const moneyFields = new Set([
    "discountValue",
    "minimumPurchase",
    "maxDiscount",
    "initialBalance",
    "balance",
  ]);

  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (moneyFields.has(key) && value !== null && value !== undefined) {
        return [key, Number(value)];
      }
      return [key, value];
    })
  );
};

const getPagination = (page, limit, total) => ({
  total,
  page,
  limit,
  totalPages: Math.max(1, Math.ceil(total / limit)),
});

const createListHandler = ({ delegate, dataKey, searchFields, include }) => async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page || 1), 1);
    const limit = Math.min(Math.max(Number(req.query.limit || 10), 1), 100);
    const search = String(req.query.search || "").trim();
    const status = req.query.status;
    const where = {
      companyId: req.user.companyId,
      ...(status !== undefined && status !== "" && status !== "all"
        ? { status: toBool(status) }
        : {}),
      ...(search
        ? {
            OR: searchFields.map((field) => ({
              [field]: { contains: search, mode: "insensitive" },
            })),
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      prisma[delegate].findMany({
        where,
        include,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma[delegate].count({ where }),
    ]);

    const items = rows.map(normalizeRow);
    return res.status(200).json({
      success: true,
      message: `${dataKey} fetched successfully`,
      data: {
        [dataKey]: items,
        items,
        pagination: getPagination(page, limit, total),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getCouponData = (body) => {
  const code = String(body.code || "").trim().toUpperCase();
  const name = String(body.name || "").trim();
  if (!code) throw makeHttpError(400, "Coupon code is required");
  if (!name) throw makeHttpError(400, "Coupon name is required");

  const discountType = normalizeDiscountType(body.discountType);
  const startDate = toDateOrNull(body.startDate, "Start date");
  const expiryDate = toDateOrNull(body.expiryDate, "Expiry date");
  validateDateRange(startDate, expiryDate);

  return {
    code,
    name,
    discountType,
    discountValue: validateDiscountValue(discountType, body.discountValue),
    minimumPurchase: toMoney(body.minimumPurchase, "Minimum purchase"),
    maxDiscount: toMoney(body.maxDiscount, "Maximum discount"),
    startDate,
    expiryDate,
    usageLimit: toWholeNumber(body.usageLimit, "Usage limit"),
    status: toBool(body.status),
  };
};

const getGiftCardData = (body, { currentBalance } = {}) => {
  const cardNo = String(body.cardNo || body.code || "").trim().toUpperCase();
  const holderName = String(body.holderName || body.name || "").trim();
  if (!cardNo) throw makeHttpError(400, "Gift card number is required");
  if (!holderName) throw makeHttpError(400, "Holder name is required");

  const initialBalance = toMoney(body.initialBalance, "Initial balance");
  const balance =
    body.balance === undefined || body.balance === null || body.balance === ""
      ? currentBalance ?? initialBalance
      : toMoney(body.balance, "Current balance");

  return {
    cardNo,
    holderName,
    initialBalance,
    balance,
    expiryDate: toDateOrNull(body.expiryDate, "Expiry date"),
    status: toBool(body.status),
  };
};

const validateDiscountTarget = async (body, companyId) => {
  const appliesTo = String(body.appliesTo || "ALL_PRODUCTS").trim().toUpperCase();
  if (!DISCOUNT_TARGETS.has(appliesTo)) throw makeHttpError(400, "Invalid discount target");

  if (appliesTo === "CATEGORY") {
    const categoryId = String(body.categoryId || "").trim();
    if (!categoryId) throw makeHttpError(400, "Category is required for a category discount");
    const category = await prisma.category.findFirst({ where: { id: categoryId, companyId } });
    if (!category) throw makeHttpError(400, "Selected category does not belong to this company");
    return { appliesTo, categoryId, productId: null };
  }

  if (appliesTo === "PRODUCT") {
    const productId = String(body.productId || "").trim();
    if (!productId) throw makeHttpError(400, "Product is required for a product discount");
    const product = await prisma.product.findFirst({ where: { id: productId, companyId } });
    if (!product) throw makeHttpError(400, "Selected product does not belong to this company");
    return { appliesTo, categoryId: null, productId };
  }

  return { appliesTo: "ALL_PRODUCTS", categoryId: null, productId: null };
};

const getDiscountData = async (body, companyId) => {
  const name = String(body.name || "").trim();
  if (!name) throw makeHttpError(400, "Discount name is required");

  const discountType = normalizeDiscountType(body.discountType);
  const startDate = toDateOrNull(body.startDate, "Start date");
  const expiryDate = toDateOrNull(body.expiryDate, "Expiry date");
  validateDateRange(startDate, expiryDate);

  return {
    code: body.code ? String(body.code).trim().toUpperCase() : null,
    name,
    discountType,
    discountValue: validateDiscountValue(discountType, body.discountValue),
    ...(await validateDiscountTarget(body, companyId)),
    startDate,
    expiryDate,
    status: toBool(body.status),
  };
};

const createCoupon = async (req, res, next) => {
  try {
    const coupon = await prisma.coupon.create({
      data: {
        id: randomUUID(),
        companyId: req.user.companyId,
        createdById: req.user.id,
        ...getCouponData(req.body || {}),
      },
    });
    return res.status(201).json({ success: true, message: "Coupon created successfully", data: { coupon: normalizeRow(coupon) } });
  } catch (error) {
    if (error.code === "P2002" || error.code === "23505") {
      return res.status(409).json({ success: false, message: "Coupon code already exists" });
    }
    next(error);
  }
};

const createGiftCard = async (req, res, next) => {
  try {
    const giftCard = await prisma.giftCard.create({
      data: {
        id: randomUUID(),
        companyId: req.user.companyId,
        createdById: req.user.id,
        ...getGiftCardData(req.body || {}),
      },
    });
    return res.status(201).json({ success: true, message: "Gift card created successfully", data: { giftCard: normalizeRow(giftCard) } });
  } catch (error) {
    if (error.code === "P2002" || error.code === "23505") {
      return res.status(409).json({ success: false, message: "Gift card number already exists" });
    }
    next(error);
  }
};

const createDiscount = async (req, res, next) => {
  try {
    const discount = await prisma.discount.create({
      data: {
        id: randomUUID(),
        companyId: req.user.companyId,
        createdById: req.user.id,
        ...(await getDiscountData(req.body || {}, req.user.companyId)),
      },
      include: { category: { select: { id: true, name: true } }, product: { select: { id: true, name: true } } },
    });
    return res.status(201).json({ success: true, message: "Discount created successfully", data: { discount: normalizeRow(discount) } });
  } catch (error) {
    next(error);
  }
};

const updateCoupon = async (req, res, next) => {
  try {
    const current = await prisma.coupon.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!current) return res.status(404).json({ success: false, message: "Coupon not found" });
    const coupon = await prisma.coupon.update({
      where: { id: current.id },
      data: getCouponData({ ...current, ...(req.body || {}) }),
    });
    return res.status(200).json({ success: true, message: "Coupon updated successfully", data: { coupon: normalizeRow(coupon) } });
  } catch (error) {
    if (error.code === "P2002" || error.code === "23505") {
      return res.status(409).json({ success: false, message: "Coupon code already exists" });
    }
    next(error);
  }
};

const updateGiftCard = async (req, res, next) => {
  try {
    const current = await prisma.giftCard.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!current) return res.status(404).json({ success: false, message: "Gift card not found" });
    const giftCard = await prisma.giftCard.update({
      where: { id: current.id },
      data: getGiftCardData({ ...current, ...(req.body || {}) }, { currentBalance: Number(current.balance) }),
    });
    return res.status(200).json({ success: true, message: "Gift card updated successfully", data: { giftCard: normalizeRow(giftCard) } });
  } catch (error) {
    if (error.code === "P2002" || error.code === "23505") {
      return res.status(409).json({ success: false, message: "Gift card number already exists" });
    }
    next(error);
  }
};

const updateDiscount = async (req, res, next) => {
  try {
    const current = await prisma.discount.findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!current) return res.status(404).json({ success: false, message: "Discount not found" });
    const discount = await prisma.discount.update({
      where: { id: current.id },
      data: await getDiscountData({ ...current, ...(req.body || {}) }, req.user.companyId),
      include: { category: { select: { id: true, name: true } }, product: { select: { id: true, name: true } } },
    });
    return res.status(200).json({ success: true, message: "Discount updated successfully", data: { discount: normalizeRow(discount) } });
  } catch (error) {
    next(error);
  }
};

const createDeleteHandler = ({ delegate, label }) => async (req, res, next) => {
  try {
    const current = await prisma[delegate].findFirst({ where: { id: req.params.id, companyId: req.user.companyId } });
    if (!current) return res.status(404).json({ success: false, message: `${label} not found` });
    await prisma[delegate].delete({ where: { id: current.id } });
    return res.status(200).json({ success: true, message: `${label} deleted successfully` });
  } catch (error) {
    next(error);
  }
};

const getDiscountOptions = async (req, res, next) => {
  try {
    const options = { where: { companyId: req.user.companyId, status: true }, select: { id: true, name: true }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 100 };
    const [categories, products] = await Promise.all([
      prisma.category.findMany(options), prisma.product.findMany(options),
    ]);
    return res.status(200).json({ success: true, data: { categories, products } });
  } catch (error) { next(error); }
};

module.exports = {
  getDiscountOptions,
  getCoupons: createListHandler({ delegate: "coupon", dataKey: "coupons", searchFields: ["code", "name"] }),
  createCoupon,
  updateCoupon,
  deleteCoupon: createDeleteHandler({ delegate: "coupon", label: "Coupon" }),
  getGiftCards: createListHandler({ delegate: "giftCard", dataKey: "giftCards", searchFields: ["cardNo", "holderName"] }),
  createGiftCard,
  updateGiftCard,
  deleteGiftCard: createDeleteHandler({ delegate: "giftCard", label: "Gift card" }),
  getDiscounts: createListHandler({
    delegate: "discount",
    dataKey: "discounts",
    searchFields: ["name", "code"],
    include: {
      category: { select: { id: true, name: true } },
      product: { select: { id: true, name: true } },
    },
  }),
  createDiscount,
  updateDiscount,
  deleteDiscount: createDeleteHandler({ delegate: "discount", label: "Discount" }),
};
