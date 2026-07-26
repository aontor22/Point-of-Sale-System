const crypto = require("crypto");
const prisma = require("../../config/prisma");
const accounting = require("../finance/accounting.service");

const money = (value) => Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const asPositiveInt = (value) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : 0;
};

const PAYMENT_METHODS = new Set([
  "CASH",
  "CARD",
  "SCAN",
  "POINTS",
  "DEPOSIT",
  "CHEQUE",
  "BANK",
  "BKASH",
  "NAGAD",
  "ROCKET",
  "PAYPAL",
  "STRIPE",
]);

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const RETURN_OPERATION_INCLUDE = {
  createdBy: { select: { id: true, fullName: true, email: true } },
  returnItems: {
    include: {
      product: { select: { id: true, name: true, sku: true } },
      productBatch: { select: { id: true, batchNo: true } },
    },
  },
  exchangeItems: {
    include: {
      product: { select: { id: true, name: true, sku: true } },
      productBatch: { select: { id: true, batchNo: true } },
    },
  },
  payments: true,
};

const SALE_RESULT_INCLUDE = {
  store: true,
  warehouse: true,
  customer: true,
  createdBy: { select: { id: true, fullName: true, email: true, avatar: true } },
  returnedBy: { select: { id: true, fullName: true, email: true } },
  items: {
    include: {
      product: true,
      productBatch: true,
    },
  },
  payments: true,
  returnOperations: {
    orderBy: { createdAt: "desc" },
    include: RETURN_OPERATION_INCLUDE,
  },
};

const mergeReturnItems = (items = []) => {
  const merged = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const saleItemId = String(item?.saleItemId || "").trim();
    const quantity = asPositiveInt(item?.quantity);
    if (!saleItemId || !quantity) continue;
    merged.set(saleItemId, (merged.get(saleItemId) || 0) + quantity);
  }
  return [...merged.entries()].map(([saleItemId, quantity]) => ({ saleItemId, quantity }));
};

const mergeExchangeItems = (items = []) => {
  const merged = new Map();
  for (const item of Array.isArray(items) ? items : []) {
    const productId = String(item?.productId || "").trim();
    const productBatchId = String(item?.productBatchId || "").trim() || null;
    const quantity = asPositiveInt(item?.quantity);
    if (!productId || !quantity) continue;
    const key = `${productId}:${productBatchId || ""}`;
    const existing = merged.get(key) || { productId, productBatchId, quantity: 0 };
    existing.quantity += quantity;
    merged.set(key, existing);
  }
  return [...merged.values()];
};

const sortReturnItems = (items) =>
  [...items].sort((a, b) => a.saleItemId.localeCompare(b.saleItemId));

const sortExchangeItems = (items) =>
  [...items].sort((a, b) => {
    const productOrder = a.productId.localeCompare(b.productId);
    if (productOrder !== 0) return productOrder;
    return String(a.productBatchId || "").localeCompare(String(b.productBatchId || ""));
  });

const makeRequestHash = (payload) =>
  crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");

const allocateMoney = (total, weights) => {
  const normalizedTotal = money(total);
  const totalWeight = weights.reduce((sum, value) => sum + Number(value || 0), 0);
  if (!weights.length) return [];
  if (totalWeight <= 0) return weights.map(() => 0);

  let allocated = 0;
  return weights.map((weight, index) => {
    if (index === weights.length - 1) return money(normalizedTotal - allocated);
    const share = money(normalizedTotal * (Number(weight || 0) / totalWeight));
    allocated = money(allocated + share);
    return share;
  });
};

const allocateFifoBatches = async (
  tx,
  { companyId, productId, quantity, warehouseId, storeId, requestedBatchId }
) => {
  const qty = asPositiveInt(quantity);
  if (!qty) return { allocations: [], remainder: 0 };

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const batches = await tx.productBatch.findMany({
    where: {
      companyId,
      productId,
      status: true,
      quantity: { gt: 0 },
      OR: [{ expiryDate: null }, { expiryDate: { gte: today } }],
      ...(warehouseId && { warehouseId }),
      ...(storeId && { storeId }),
      ...(requestedBatchId && { id: requestedBatchId }),
    },
    orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
  });

  let remaining = qty;
  const allocations = [];
  for (const batch of batches) {
    if (remaining <= 0) break;
    const available = Number(batch.quantity || 0);
    if (available <= 0) continue;
    const take = Math.min(available, remaining);
    allocations.push({ batch, quantity: take });
    remaining -= take;
  }

  return { allocations, remainder: remaining };
};

const validateMethod = (value, fieldName) => {
  if (!value) return "CASH";
  const normalized = String(value).trim().toUpperCase();
  if (!PAYMENT_METHODS.has(normalized)) {
    throw createHttpError(400, `${fieldName} is invalid`);
  }
  return normalized;
};

const findExistingOperation = (client, companyId, requestId) =>
  client.saleReturn.findFirst({
    where: { companyId, requestId },
    include: RETURN_OPERATION_INCLUDE,
  });

const runSerializable = async (work) => {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 20000,
      });
    } catch (error) {
      lastError = error;
      if (error?.code !== "P2034" || attempt === 2) throw error;
    }
  }
  throw lastError;
};

const getReturnContext = async ({ companyId, saleId }) => {
  const sale = await prisma.sale.findFirst({
    where: { id: saleId, companyId },
    include: SALE_RESULT_INCLUDE,
  });

  if (!sale) throw createHttpError(404, "Sale not found");

  return {
    sale,
    items: sale.items.map((item) => ({
      ...item,
      returnedQuantity: Number(item.returnedQuantity || 0),
      returnableQuantity: Math.max(
        Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
        0
      ),
    })),
    history: sale.returnOperations,
    financials: {
      originalGrandTotal: Number(sale.originalGrandTotal ?? sale.grandTotal ?? 0),
      currentGrandTotal: Number(sale.grandTotal || 0),
      netSubtotal: Number(sale.netSubtotal ?? sale.subtotal ?? 0),
      netDiscount: Number(sale.netDiscount ?? sale.discount ?? 0),
      netTax: Number(sale.netTax ?? sale.tax ?? 0),
      netShipping: Number(sale.netShipping ?? sale.shipping ?? 0),
      paidAmount: Number(sale.paidAmount || 0),
      dueAmount: Number(sale.dueAmount || 0),
      returnCreditTotal: Number(sale.returnCreditTotal || 0),
      exchangeChargeTotal: Number(sale.exchangeChargeTotal || 0),
    },
  };
};

const executeReturnExchange = async ({
  companyId,
  userId,
  saleId,
  requestId,
  reason,
  returnItems,
  exchangeItems,
  refundMethod,
  additionalPaymentMethod,
  additionalPaymentAmount,
  returnAll = false,
}) => {
  const normalizedRequestId = String(requestId || "").trim();
  await accounting.assertPeriodEditable({ companyId, entryDate: new Date() });
  const normalizedReason = String(reason || "").trim();
  if (normalizedRequestId.length < 8 || normalizedRequestId.length > 120) {
    throw createHttpError(400, "A valid requestId between 8 and 120 characters is required");
  }
  if (normalizedReason.length < 3 || normalizedReason.length > 500) {
    throw createHttpError(400, "Return reason must be between 3 and 500 characters");
  }

  const parsedAdditionalPayment =
    additionalPaymentAmount === undefined ||
    additionalPaymentAmount === null ||
    additionalPaymentAmount === ""
      ? 0
      : Number(additionalPaymentAmount);
  if (!Number.isFinite(parsedAdditionalPayment) || parsedAdditionalPayment < 0) {
    throw createHttpError(400, "Additional payment amount must be a valid non-negative number");
  }
  const requestedAdditional = money(parsedAdditionalPayment);
  const requestedReturnItems = sortReturnItems(mergeReturnItems(returnItems));
  const requestedExchangeItems = sortExchangeItems(mergeExchangeItems(exchangeItems));
  if (!returnAll && !requestedReturnItems.length) {
    throw createHttpError(400, "Select at least one product quantity to return");
  }

  const requestHash = makeRequestHash({
    saleId,
    reason: normalizedReason,
    returnAll: Boolean(returnAll),
    returnItems: returnAll ? [] : requestedReturnItems,
    exchangeItems: requestedExchangeItems,
    refundMethod: String(refundMethod || "CASH").trim().toUpperCase(),
    additionalPaymentMethod: String(additionalPaymentMethod || "CASH").trim().toUpperCase(),
    additionalPaymentAmount: requestedAdditional,
  });

  const assertMatchingDuplicate = (operation) => {
    if (operation.saleId !== saleId || operation.requestHash !== requestHash) {
      throw createHttpError(
        409,
        "This requestId was already used for a different return or exchange payload"
      );
    }
  };

  const duplicate = await findExistingOperation(prisma, companyId, normalizedRequestId);
  if (duplicate) {
    assertMatchingDuplicate(duplicate);
    const sale = await prisma.sale.findFirst({
      where: { id: duplicate.saleId, companyId },
      include: SALE_RESULT_INCLUDE,
    });
    return { operation: duplicate, sale, duplicate: true };
  }

  try {
    return await runSerializable(async (tx) => {
      const existingDuplicate = await findExistingOperation(tx, companyId, normalizedRequestId);
      if (existingDuplicate) {
        assertMatchingDuplicate(existingDuplicate);
        const sale = await tx.sale.findFirst({
          where: { id: existingDuplicate.saleId, companyId },
          include: SALE_RESULT_INCLUDE,
        });
        return { operation: existingDuplicate, sale, duplicate: true };
      }

      const sale = await tx.sale.findFirst({
        where: { id: saleId, companyId },
        include: {
          items: { include: { product: true, productBatch: true } },
          payments: true,
          giftCard: true,
        },
      });

      if (!sale) throw createHttpError(404, "Sale not found");
      if (!["COMPLETED", "PARTIALLY_RETURNED"].includes(sale.status)) {
        throw createHttpError(409, "Only completed or partially returned sales can be processed");
      }

      let normalizedReturns = requestedReturnItems;
      if (returnAll) {
        normalizedReturns = sale.items
          .map((item) => ({
            saleItemId: item.id,
            quantity: Math.max(
              Number(item.quantity || 0) - Number(item.returnedQuantity || 0),
              0
            ),
          }))
          .filter((item) => item.quantity > 0);
      }
      const normalizedExchanges = requestedExchangeItems;
      if (!normalizedReturns.length) {
        throw createHttpError(400, "Select at least one product quantity to return");
      }

      const saleItemMap = new Map(sale.items.map((item) => [item.id, item]));
      const selectedReturnRows = [];
      for (const requested of normalizedReturns) {
        const item = saleItemMap.get(requested.saleItemId);
        if (!item) throw createHttpError(400, "A selected sale item does not belong to this sale");
        const returnedQuantity = Number(item.returnedQuantity || 0);
        const returnableQuantity = Number(item.quantity || 0) - returnedQuantity;
        if (requested.quantity > returnableQuantity) {
          throw createHttpError(
            409,
            `${item.product?.name || "Product"} only has ${Math.max(returnableQuantity, 0)} returnable unit(s)`
          );
        }

        const claim = await tx.saleItem.updateMany({
          where: {
            id: item.id,
            saleId: sale.id,
            returnedQuantity,
            quantity: { gte: returnedQuantity + requested.quantity },
          },
          data: { returnedQuantity: { increment: requested.quantity } },
        });
        if (claim.count !== 1) {
          throw createHttpError(409, "Another return changed this sale. Refresh and try again");
        }

        const subtotal = money(Number(item.price || 0) * requested.quantity);
        selectedReturnRows.push({ item, quantity: requested.quantity, subtotal });

        const productRestore = await tx.product.updateMany({
          where: { id: item.productId, companyId },
          data: { quantity: { increment: requested.quantity } },
        });
        if (productRestore.count !== 1) {
          throw createHttpError(409, "A returned product is no longer available in this company");
        }

        if (item.productBatchId) {
          const batchRestore = await tx.productBatch.updateMany({
            where: {
              id: item.productBatchId,
              productId: item.productId,
              companyId,
            },
            data: { quantity: { increment: requested.quantity } },
          });
          if (batchRestore.count !== 1) {
            throw createHttpError(409, "The original product batch could not be restored");
          }
        }

        await tx.stockMovement.create({
          data: {
            companyId,
            productId: item.productId,
            productBatchId: item.productBatchId || null,
            warehouseId: sale.warehouseId || item.productBatch?.warehouseId || null,
            storeId: sale.storeId || item.productBatch?.storeId || null,
            type: "RETURN_IN",
            quantity: requested.quantity,
            referenceNo: sale.invoiceNo,
            note: `Partial return: ${normalizedReason}`,
            createdById: userId,
          },
        });
      }

      const allOriginalItemsReturned = sale.items.every((item) => {
        const selected = normalizedReturns.find((row) => row.saleItemId === item.id)?.quantity || 0;
        return Number(item.returnedQuantity || 0) + selected >= Number(item.quantity || 0);
      });

      const priorTotals = await tx.saleReturn.aggregate({
        where: { companyId, saleId: sale.id },
        _sum: {
          discountAmount: true,
          taxAmount: true,
          shippingAmount: true,
          giftCardRefundAmount: true,
        },
      });

      const returnedSubtotal = money(
        selectedReturnRows.reduce((sum, row) => sum + row.subtotal, 0)
      );
      const originalSubtotal = Math.max(Number(sale.subtotal || 0), 0.01);
      const ratio = Math.min(returnedSubtotal / originalSubtotal, 1);
      const remainingDiscount = money(
        Math.max(Number(sale.discount || 0) - Number(priorTotals._sum.discountAmount || 0), 0)
      );
      const remainingTax = money(
        Math.max(Number(sale.tax || 0) - Number(priorTotals._sum.taxAmount || 0), 0)
      );
      const remainingShipping = money(
        Math.max(Number(sale.shipping || 0) - Number(priorTotals._sum.shippingAmount || 0), 0)
      );

      const discountAmount = allOriginalItemsReturned
        ? remainingDiscount
        : money(Math.min(remainingDiscount, Number(sale.discount || 0) * ratio));
      const taxAmount = allOriginalItemsReturned
        ? remainingTax
        : money(Math.min(remainingTax, Number(sale.tax || 0) * ratio));
      const shippingAmount = allOriginalItemsReturned
        ? remainingShipping
        : money(Math.min(remainingShipping, Number(sale.shipping || 0) * ratio));
      const returnAmount = money(
        Math.max(returnedSubtotal - discountAmount + taxAmount + shippingAmount, 0)
      );

      const exchangeProductIds = [...new Set(normalizedExchanges.map((item) => item.productId))];
      const products = exchangeProductIds.length
        ? await tx.product.findMany({
            where: { id: { in: exchangeProductIds }, companyId, status: true },
          })
        : [];
      const productMap = new Map(products.map((product) => [product.id, product]));
      if (productMap.size !== exchangeProductIds.length) {
        throw createHttpError(400, "One or more exchange products are invalid or inactive");
      }

      const exchangePrepared = normalizedExchanges.map((requested) => {
        const product = productMap.get(requested.productId);
        if (Number(product.quantity || 0) < requested.quantity) {
          throw createHttpError(
            409,
            `${product.name} only has ${Number(product.quantity || 0)} unit(s) in stock`
          );
        }
        return {
          ...requested,
          product,
          unitPrice: money(product.price),
          subtotal: money(Number(product.price || 0) * requested.quantity),
        };
      });

      const exchangeSubtotal = money(
        exchangePrepared.reduce((sum, row) => sum + row.subtotal, 0)
      );
      const effectiveTaxRate = Number(sale.tax || 0) > 0
        ? Number(sale.tax || 0) / Math.max(Number(sale.subtotal || 0) - Number(sale.discount || 0), 0.01)
        : 0;
      const exchangeTax = money(exchangeSubtotal * effectiveTaxRate);
      const exchangeAmount = money(exchangeSubtotal + exchangeTax);

      const currentGrandTotal = money(sale.grandTotal);
      const currentPaidAmount = money(sale.paidAmount);
      const currentNetSubtotal = money(sale.netSubtotal ?? sale.subtotal);
      const currentNetDiscount = money(sale.netDiscount ?? sale.discount);
      const currentNetTax = money(sale.netTax ?? sale.tax);
      const currentNetShipping = money(sale.netShipping ?? sale.shipping);
      const nextNetSubtotal = money(
        Math.max(currentNetSubtotal - returnedSubtotal + exchangeSubtotal, 0)
      );
      const nextNetDiscount = money(Math.max(currentNetDiscount - discountAmount, 0));
      const nextNetTax = money(Math.max(currentNetTax - taxAmount + exchangeTax, 0));
      const nextNetShipping = money(Math.max(currentNetShipping - shippingAmount, 0));
      const nextGrandTotal = money(
        Math.max(
          nextNetSubtotal - nextNetDiscount + nextNetTax + nextNetShipping,
          0
        )
      );
      const arithmeticGrandTotal = money(
        Math.max(currentGrandTotal - returnAmount + exchangeAmount, 0)
      );
      if (Math.abs(nextGrandTotal - arithmeticGrandTotal) > 0.01) {
        throw createHttpError(409, "Sale financial components could not be reconciled safely");
      }
      const refundDue = money(Math.max(currentPaidAmount - nextGrandTotal, 0));
      const additionalDue = money(Math.max(nextGrandTotal - currentPaidAmount, 0));
      if (requestedAdditional > additionalDue) {
        throw createHttpError(400, `Additional payment cannot exceed ${additionalDue.toFixed(2)}`);
      }
      if (refundDue > 0 && requestedAdditional > 0) {
        throw createHttpError(400, "Additional payment is not allowed when this operation produces a refund");
      }

      const remainingGiftCardRefund = money(
        Math.max(
          Number(sale.giftCardAmount || 0) - Number(priorTotals._sum.giftCardRefundAmount || 0),
          0
        )
      );
      const giftCardRefundAmount = money(Math.min(refundDue, remainingGiftCardRefund));
      const cashRefundAmount = money(Math.max(refundDue - giftCardRefundAmount, 0));
      const resolvedRefundMethod = cashRefundAmount > 0
        ? validateMethod(refundMethod, "Refund method")
        : null;
      const resolvedAdditionalMethod = requestedAdditional > 0
        ? validateMethod(additionalPaymentMethod, "Additional payment method")
        : null;

      const priorExchangeOperation = await tx.saleReturn.findFirst({
        where: {
          companyId,
          saleId: sale.id,
          type: "EXCHANGE",
        },
        select: { id: true },
      });
      const finalStatus =
        allOriginalItemsReturned && !priorExchangeOperation && exchangePrepared.length === 0
          ? "RETURNED"
          : "PARTIALLY_RETURNED";

      const operation = await tx.saleReturn.create({
        data: {
          companyId,
          saleId: sale.id,
          requestId: normalizedRequestId,
          requestHash,
          type: exchangePrepared.length ? "EXCHANGE" : "RETURN",
          reason: normalizedReason,
          returnedSubtotal,
          discountAmount,
          taxAmount,
          shippingAmount,
          returnAmount,
          exchangeSubtotal,
          exchangeTax,
          exchangeAmount,
          giftCardRefundAmount,
          cashRefundAmount,
          additionalPaymentAmount: requestedAdditional,
          netAmount: money(exchangeAmount - returnAmount),
          refundMethod: resolvedRefundMethod,
          additionalPaymentMethod: resolvedAdditionalMethod,
          createdById: userId,
        },
      });

      const weights = selectedReturnRows.map((row) => row.subtotal);
      const discountShares = allocateMoney(discountAmount, weights);
      const taxShares = allocateMoney(taxAmount, weights);
      const shippingShares = allocateMoney(shippingAmount, weights);
      for (let index = 0; index < selectedReturnRows.length; index += 1) {
        const row = selectedReturnRows[index];
        const refundAmount = money(
          row.subtotal - discountShares[index] + taxShares[index] + shippingShares[index]
        );
        await tx.saleReturnItem.create({
          data: {
            saleReturnId: operation.id,
            saleItemId: row.item.id,
            productId: row.item.productId,
            productBatchId: row.item.productBatchId || null,
            quantity: row.quantity,
            unitPrice: row.item.price,
            subtotal: row.subtotal,
            discountAmount: discountShares[index],
            taxAmount: taxShares[index],
            shippingAmount: shippingShares[index],
            refundAmount,
          },
        });
      }

      const exchangeTaxShares = allocateMoney(
        exchangeTax,
        exchangePrepared.map((row) => row.subtotal)
      );
      for (let index = 0; index < exchangePrepared.length; index += 1) {
        const row = exchangePrepared[index];
        const { allocations, remainder } = await allocateFifoBatches(tx, {
          companyId,
          productId: row.productId,
          quantity: row.quantity,
          warehouseId: sale.warehouseId || null,
          storeId: sale.storeId || null,
          requestedBatchId: row.productBatchId,
        });

        if (row.productBatchId && remainder > 0) {
          throw createHttpError(
            409,
            `${row.product.name} does not have enough stock in the selected batch`
          );
        }

        const productClaim = await tx.product.updateMany({
          where: {
            id: row.productId,
            companyId,
            quantity: { gte: row.quantity },
          },
          data: { quantity: { decrement: row.quantity } },
        });
        if (productClaim.count !== 1) {
          throw createHttpError(409, `${row.product.name} stock changed. Refresh and try again`);
        }

        const taxPerUnit = row.quantity > 0 ? exchangeTaxShares[index] / row.quantity : 0;
        for (const allocation of allocations) {
          const batchClaim = await tx.productBatch.updateMany({
            where: {
              id: allocation.batch.id,
              companyId,
              quantity: { gte: allocation.quantity },
            },
            data: { quantity: { decrement: allocation.quantity } },
          });
          if (batchClaim.count !== 1) {
            throw createHttpError(409, `${row.product.name} batch stock changed. Refresh and try again`);
          }
          const subtotal = money(row.unitPrice * allocation.quantity);
          const allocatedTax = money(taxPerUnit * allocation.quantity);
          await tx.saleExchangeItem.create({
            data: {
              saleReturnId: operation.id,
              productId: row.productId,
              productBatchId: allocation.batch.id,
              batchNo: allocation.batch.batchNo,
              quantity: allocation.quantity,
              unitPrice: row.unitPrice,
              subtotal,
              taxAmount: allocatedTax,
              total: money(subtotal + allocatedTax),
            },
          });
          await tx.stockMovement.create({
            data: {
              companyId,
              productId: row.productId,
              productBatchId: allocation.batch.id,
              warehouseId: sale.warehouseId || allocation.batch.warehouseId || null,
              storeId: sale.storeId || allocation.batch.storeId || null,
              type: "SALE",
              quantity: allocation.quantity,
              referenceNo: sale.invoiceNo,
              note: `Exchange issued from batch ${allocation.batch.batchNo}`,
              createdById: userId,
            },
          });
        }

        if (remainder > 0) {
          const subtotal = money(row.unitPrice * remainder);
          const allocatedTax = money(taxPerUnit * remainder);
          await tx.saleExchangeItem.create({
            data: {
              saleReturnId: operation.id,
              productId: row.productId,
              quantity: remainder,
              unitPrice: row.unitPrice,
              subtotal,
              taxAmount: allocatedTax,
              total: money(subtotal + allocatedTax),
            },
          });
          await tx.stockMovement.create({
            data: {
              companyId,
              productId: row.productId,
              warehouseId: sale.warehouseId || null,
              storeId: sale.storeId || null,
              type: "SALE",
              quantity: remainder,
              referenceNo: sale.invoiceNo,
              note: "Exchange issued from unbatched stock",
              createdById: userId,
            },
          });
        }
      }

      if (giftCardRefundAmount > 0) {
        if (!sale.giftCardId) throw createHttpError(409, "The original gift card is unavailable");
        const restored = await tx.giftCard.updateMany({
          where: { id: sale.giftCardId, companyId },
          data: { balance: { increment: giftCardRefundAmount }, status: true },
        });
        if (restored.count !== 1) throw createHttpError(409, "Gift-card refund could not be restored");
        await tx.payment.create({
          data: {
            companyId,
            saleId: sale.id,
            saleReturnId: operation.id,
            paymentMethod: "GIFT_CARD",
            direction: "REFUND",
            amount: giftCardRefundAmount,
            referenceNo: sale.giftCardNo || `RETURN-${operation.id}`,
            status: "REFUNDED",
          },
        });
      }

      if (cashRefundAmount > 0) {
        await tx.payment.create({
          data: {
            companyId,
            saleId: sale.id,
            saleReturnId: operation.id,
            paymentMethod: resolvedRefundMethod,
            direction: "REFUND",
            amount: cashRefundAmount,
            referenceNo: `RETURN-${operation.id}`,
            status: "REFUNDED",
          },
        });
      }

      if (requestedAdditional > 0) {
        await tx.payment.create({
          data: {
            companyId,
            saleId: sale.id,
            saleReturnId: operation.id,
            paymentMethod: resolvedAdditionalMethod,
            direction: "PAYMENT",
            amount: requestedAdditional,
            referenceNo: `EXCHANGE-${operation.id}`,
            status: "PAID",
          },
        });
      }

      const nextPaidAmount = money(currentPaidAmount - refundDue + requestedAdditional);
      const nextDueAmount = money(Math.max(nextGrandTotal - nextPaidAmount, 0));
      const saleClaim = await tx.sale.updateMany({
        where: {
          id: sale.id,
          companyId,
          status: sale.status,
          updatedAt: sale.updatedAt,
        },
        data: {
          originalGrandTotal: sale.originalGrandTotal ?? sale.grandTotal,
          netSubtotal: nextNetSubtotal,
          netDiscount: nextNetDiscount,
          netTax: nextNetTax,
          netShipping: nextNetShipping,
          grandTotal: nextGrandTotal,
          paidAmount: nextPaidAmount,
          dueAmount: nextDueAmount,
          returnCreditTotal: { increment: returnAmount },
          exchangeChargeTotal: { increment: exchangeAmount },
          status: finalStatus,
          returnReason: normalizedReason,
          returnedAt: new Date(),
          returnedById: userId,
        },
      });
      if (saleClaim.count !== 1) {
        throw createHttpError(409, "Sale changed while the return was being processed");
      }

      if (finalStatus === "RETURNED" && sale.couponId) {
        await tx.coupon.updateMany({
          where: { id: sale.couponId, companyId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }

      await tx.auditLog.create({
        data: {
          companyId,
          userId,
          module: "sales",
          action: exchangePrepared.length ? "PARTIAL_RETURN_EXCHANGE" : "PARTIAL_RETURN",
          method: "POST",
          path: `/sales/${sale.id}/return-exchange`,
          status: "SUCCESS",
          statusCode: 200,
          entityType: "SaleReturn",
          entityId: operation.id,
          description: `${selectedReturnRows.length} return line(s), ${exchangePrepared.length} exchange line(s)`,
          metadata: {
            requestId: normalizedRequestId,
            returnAmount,
            exchangeAmount,
            giftCardRefundAmount,
            cashRefundAmount,
            additionalPaymentAmount: requestedAdditional,
            nextNetSubtotal,
            nextNetDiscount,
            nextNetTax,
            nextNetShipping,
            nextGrandTotal,
            nextPaidAmount,
            nextDueAmount,
            finalStatus,
          },
        },
      });

      const completedOperation = await tx.saleReturn.findUnique({
        where: { id: operation.id },
        include: RETURN_OPERATION_INCLUDE,
      });
      const completedSale = await tx.sale.findFirst({
        where: { id: sale.id, companyId },
        include: SALE_RESULT_INCLUDE,
      });
      return { operation: completedOperation, sale: completedSale, duplicate: false };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const existing = await findExistingOperation(prisma, companyId, normalizedRequestId);
      if (existing) {
        assertMatchingDuplicate(existing);
        const sale = await prisma.sale.findFirst({
          where: { id: existing.saleId, companyId },
          include: SALE_RESULT_INCLUDE,
        });
        return { operation: existing, sale, duplicate: true };
      }
    }
    throw error;
  }
};

module.exports = {
  SALE_RESULT_INCLUDE,
  RETURN_OPERATION_INCLUDE,
  executeReturnExchange,
  getReturnContext,
  __private: {
    allocateMoney,
    mergeExchangeItems,
    mergeReturnItems,
    makeRequestHash,
    money,
  },
};
