const DEFAULT_POS_TAX_RATE = 5;

const makeHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const roundMoney = (value) => Number((Number(value || 0) + Number.EPSILON).toFixed(2));

const normalizeCode = (value) => String(value || "").trim().toUpperCase();

const normalizeTaxPolicy = (settings = {}) => {
  const enabled =
    settings.enableTax === undefined
      ? true
      : ["true", "1", "yes", "on", "enabled"].includes(
          String(settings.enableTax).toLowerCase()
        ) || settings.enableTax === true;
  const rate = Number(settings.defaultTaxRate);
  const inclusive =
    ["true", "1", "yes", "on", "enabled"].includes(
      String(settings.taxInclusive).toLowerCase()
    ) || settings.taxInclusive === true;

  return {
    enabled,
    rate: enabled && Number.isFinite(rate) ? Math.min(Math.max(rate, 0), 100) : 0,
    inclusive,
    name: String(settings.taxName || "VAT").trim() || "VAT",
  };
};

const assertActiveWindow = (record, label, now = new Date()) => {
  if (!record?.status) throw makeHttpError(400, `${label} is inactive`);

  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  if (record.startDate && new Date(record.startDate) > endOfToday) {
    throw makeHttpError(400, `${label} has not started yet`);
  }
  if (record.expiryDate && new Date(record.expiryDate) < startOfToday) {
    throw makeHttpError(400, `${label} has expired`);
  }
};

const calculateDiscountAmount = ({ discountType, discountValue, eligibleSubtotal, maxDiscount = 0 }) => {
  const eligible = Math.max(roundMoney(eligibleSubtotal), 0);
  const value = Math.max(Number(discountValue || 0), 0);
  let amount = discountType === "FIXED" ? value : eligible * (Math.min(value, 100) / 100);

  if (Number(maxDiscount || 0) > 0) amount = Math.min(amount, Number(maxDiscount));
  return roundMoney(Math.min(amount, eligible));
};

const loadAuthoritativeSaleItems = async (db, { companyId, items, requireStock = true }) => {
  if (!Array.isArray(items) || items.length === 0) {
    throw makeHttpError(400, "At least one product is required");
  }

  const requestedByProduct = new Map();
  for (const item of items) {
    const productId = String(item?.productId || "").trim();
    const quantity = Number(item?.quantity || 0);
    if (!productId) throw makeHttpError(400, "Product is required");
    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw makeHttpError(400, "Product quantity must be a positive whole number");
    }
    requestedByProduct.set(productId, (requestedByProduct.get(productId) || 0) + quantity);
  }

  const productIds = [...requestedByProduct.keys()];
  const products = await db.product.findMany({
    where: { id: { in: productIds }, companyId, status: true },
  });
  const productMap = new Map(products.map((product) => [product.id, product]));

  if (products.length !== productIds.length) {
    throw makeHttpError(404, "One or more products were not found in this company");
  }

  for (const productId of productIds) {
    const product = productMap.get(productId);
    const requestedQuantity = requestedByProduct.get(productId);
    if (requireStock && Number(product.quantity || 0) < requestedQuantity) {
      throw makeHttpError(400, `${product.name} has only ${product.quantity} stock available`);
    }
  }

  const saleItems = items.map((item) => {
    const productId = String(item.productId).trim();
    const product = productMap.get(productId);
    const quantity = Number(item.quantity);
    const serverPrice = Number(product.price);
    if (!Number.isFinite(serverPrice) || serverPrice < 0) {
      throw makeHttpError(400, `${product.name} has an invalid selling price`);
    }
    const price = roundMoney(serverPrice);
    return {
      productId,
      batchNo: items.find((item) => item.productId === productId)?.batchNo || null,
      productBatchId: items.find((item) => item.productId === productId)?.productBatchId || null,
      quantity,
      price,
      subtotal: roundMoney(quantity * price),
    };
  });

  return {
    saleItems,
    productMap,
    subtotal: roundMoney(saleItems.reduce((sum, item) => sum + item.subtotal, 0)),
  };
};

const resolvePromotionPricing = async (
  db,
  {
    companyId,
    saleItems,
    productMap,
    couponCode,
    discountId,
    giftCardNo,
    giftCardAmount,
    taxSettings = {
      enableTax: true,
      defaultTaxRate: DEFAULT_POS_TAX_RATE,
      taxInclusive: false,
      taxName: "VAT",
    },
    now = new Date(),
  }
) => {
  const normalizedCouponCode = normalizeCode(couponCode);
  const normalizedDiscountId = String(discountId || "").trim();
  const normalizedGiftCardNo = normalizeCode(giftCardNo);

  if (normalizedCouponCode && normalizedDiscountId) {
    throw makeHttpError(400, "Apply either a coupon or a configured discount, not both");
  }

  const subtotal = roundMoney(saleItems.reduce((sum, item) => sum + item.subtotal, 0));
  let coupon = null;
  let discount = null;
  let discountAmount = 0;
  let promotionLabel = null;

  if (normalizedCouponCode) {
    coupon = await db.coupon.findFirst({ where: { companyId, code: normalizedCouponCode } });
    if (!coupon) throw makeHttpError(404, "Coupon not found");
    assertActiveWindow(coupon, "Coupon", now);
    if (Number(coupon.usageLimit || 0) > 0 && Number(coupon.usedCount || 0) >= Number(coupon.usageLimit)) {
      throw makeHttpError(400, "Coupon usage limit has been reached");
    }
    if (subtotal < Number(coupon.minimumPurchase || 0)) {
      throw makeHttpError(400, `Minimum purchase for this coupon is ${roundMoney(coupon.minimumPurchase)}`);
    }
    discountAmount = calculateDiscountAmount({
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      eligibleSubtotal: subtotal,
      maxDiscount: coupon.maxDiscount,
    });
    promotionLabel = coupon.code;
  }

  if (normalizedDiscountId) {
    discount = await db.discount.findFirst({ where: { id: normalizedDiscountId, companyId } });
    if (!discount) throw makeHttpError(404, "Discount not found");
    assertActiveWindow(discount, "Discount", now);

    let eligibleSubtotal = subtotal;
    if (discount.appliesTo === "CATEGORY") {
      if (!discount.categoryId) throw makeHttpError(400, "Discount has no target category");
      eligibleSubtotal = saleItems.reduce((sum, item) => {
        const product = productMap.get(item.productId);
        return product?.categoryId === discount.categoryId ? sum + item.subtotal : sum;
      }, 0);
    } else if (discount.appliesTo === "PRODUCT") {
      if (!discount.productId) throw makeHttpError(400, "Discount has no target product");
      eligibleSubtotal = saleItems.reduce(
        (sum, item) => (item.productId === discount.productId ? sum + item.subtotal : sum),
        0
      );
    }

    if (eligibleSubtotal <= 0) throw makeHttpError(400, "This discount does not apply to any item in the cart");
    discountAmount = calculateDiscountAmount({
      discountType: discount.discountType,
      discountValue: discount.discountValue,
      eligibleSubtotal,
    });
    promotionLabel = discount.name;
  }

  const taxPolicy = normalizeTaxPolicy(taxSettings);
  const taxRate = taxPolicy.rate / 100;
  const tax = roundMoney(
    taxPolicy.inclusive && taxRate > 0
      ? subtotal - subtotal / (1 + taxRate)
      : subtotal * taxRate
  );
  const shipping = 0;
  const grandTotal = roundMoney(
    Math.max(
      subtotal + (taxPolicy.inclusive ? 0 : tax) + shipping - discountAmount,
      0
    )
  );
  let giftCard = null;
  let appliedGiftCardAmount = 0;

  if (normalizedGiftCardNo) {
    giftCard = await db.giftCard.findFirst({ where: { companyId, cardNo: normalizedGiftCardNo } });
    if (!giftCard) throw makeHttpError(404, "Gift card not found");
    assertActiveWindow(giftCard, "Gift card", now);

    const availableBalance = roundMoney(giftCard.balance);
    if (availableBalance <= 0) throw makeHttpError(400, "Gift card has no available balance");

    const requestedAmount = Number(giftCardAmount || 0);
    if (!Number.isFinite(requestedAmount) || requestedAmount < 0) {
      throw makeHttpError(400, "Gift card amount is invalid");
    }
    appliedGiftCardAmount = requestedAmount > 0
      ? roundMoney(requestedAmount)
      : roundMoney(Math.min(availableBalance, grandTotal));

    if (appliedGiftCardAmount > availableBalance) {
      throw makeHttpError(400, "Gift card amount exceeds the available balance");
    }
    if (appliedGiftCardAmount > grandTotal) {
      throw makeHttpError(400, "Gift card amount cannot exceed the grand total");
    }
  } else if (Number(giftCardAmount || 0) > 0) {
    throw makeHttpError(400, "Gift card number is required");
  }

  return {
    subtotal,
    tax,
    taxRate: taxPolicy.rate,
    taxName: taxPolicy.name,
    taxInclusive: taxPolicy.inclusive,
    shipping,
    discount: discountAmount,
    grandTotal,
    coupon,
    configuredDiscount: discount,
    giftCard,
    giftCardAmount: appliedGiftCardAmount,
    remainingPayable: roundMoney(Math.max(grandTotal - appliedGiftCardAmount, 0)),
    promotionLabel,
  };
};

module.exports = {
  DEFAULT_POS_TAX_RATE,
  calculateDiscountAmount,
  loadAuthoritativeSaleItems,
  makeHttpError,
  normalizeTaxPolicy,
  resolvePromotionPricing,
  roundMoney,
};
