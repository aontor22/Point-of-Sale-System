const crypto = require("crypto");
const prisma = require("../../config/prisma");

const money = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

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

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizeRefundMethod = (value) => {
  const normalized = String(value || "CASH")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

  if (!PAYMENT_METHODS.has(normalized)) {
    throw createHttpError(400, "Refund method is invalid");
  }

  return normalized;
};

const makeRequestHash = (payload) =>
  crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");

const PURCHASE_RETURN_RESULT_INCLUDE = {
  supplier: true,
  product: {
    include: {
      category: true,
      brand: true,
      unit: true,
    },
  },
  productBatch: true,
  purchaseItem: {
    include: {
      product: true,
      productBatch: true,
    },
  },
  purchase: {
    include: {
      supplier: true,
      store: true,
      warehouse: true,
      items: {
        include: {
          product: true,
          productBatch: true,
        },
      },
      payments: true,
    },
  },
  completedBy: {
    select: { id: true, fullName: true, email: true },
  },
  payments: true,
};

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

const findBatchForReturn = async (
  tx,
  {
    companyId,
    purchase,
    item,
    returnRow,
    selectedProductBatchId,
    quantity,
  }
) => {
  const locationFilter = {
    ...(purchase.warehouseId && { warehouseId: purchase.warehouseId }),
    ...(purchase.storeId && { storeId: purchase.storeId }),
  };
  const directBatchId = returnRow.productBatchId || item.productBatchId;

  if (directBatchId) {
    // A batch already linked to the return/purchase item is the auditable
    // original batch. Legacy reconstructed rows may have incomplete location
    // metadata, so do not hide/reject this explicit link solely because a
    // store/warehouse value is missing or was normalized later.
    const directBatch = await tx.productBatch.findFirst({
      where: {
        id: directBatchId,
        companyId,
        productId: item.productId,
      },
    });

    if (directBatch) {
      if (
        selectedProductBatchId &&
        selectedProductBatchId !== directBatch.id
      ) {
        throw createHttpError(
          409,
          "This purchase line already has an original batch and it cannot be overridden"
        );
      }
      return directBatch;
    }
  }

  const expectedBatchNo = String(
    item.batchNo || `BATCH-${purchase.referenceNo}`
  ).trim();

  const expectedBatch = await tx.productBatch.findFirst({
    where: {
      companyId,
      productId: item.productId,
      batchNo: expectedBatchNo,
      ...locationFilter,
    },
    orderBy: { createdAt: "desc" },
  });

  if (expectedBatch) {
    if (
      selectedProductBatchId &&
      selectedProductBatchId !== expectedBatch.id
    ) {
      throw createHttpError(
        409,
        "The selected batch does not match the original purchase batch"
      );
    }
    return expectedBatch;
  }

  const normalizedSelectedBatchId = String(
    selectedProductBatchId || ""
  ).trim();
  if (!normalizedSelectedBatchId) {
    throw createHttpError(
      409,
      "The original purchase batch could not be found. Select an available inventory batch before completion"
    );
  }

  const selectedBatch = await tx.productBatch.findFirst({
    where: {
      id: normalizedSelectedBatchId,
      companyId,
      productId: item.productId,
      status: true,
      quantity: { gte: quantity },
      ...locationFilter,
    },
  });

  if (!selectedBatch) {
    throw createHttpError(
      409,
      "Select a valid inventory batch for the same product and stock location with enough quantity"
    );
  }

  return selectedBatch;
};

const resolvePurchaseLink = async (tx, {
  companyId,
  returnRow,
  purchaseId,
  purchaseItemId,
}) => {
  const normalizedPurchaseId = String(purchaseId || "").trim();
  const normalizedPurchaseItemId = String(purchaseItemId || "").trim();

  if (returnRow.purchase && returnRow.purchaseItem) {
    if (
      (normalizedPurchaseId && normalizedPurchaseId !== returnRow.purchase.id) ||
      (normalizedPurchaseItemId &&
        normalizedPurchaseItemId !== returnRow.purchaseItem.id)
    ) {
      throw createHttpError(
        409,
        "This purchase return is already linked to a different purchase item"
      );
    }

    return { purchase: returnRow.purchase, item: returnRow.purchaseItem };
  }

  if (!normalizedPurchaseId || !normalizedPurchaseItemId) {
    throw createHttpError(
      409,
      "This legacy return must be linked to a received purchase and product line before completion"
    );
  }

  const purchase = await tx.purchase.findFirst({
    where: {
      id: normalizedPurchaseId,
      companyId,
      status: { in: ["RECEIVED", "PARTIALLY_RETURNED"] },
    },
    include: {
      supplier: true,
      store: true,
      warehouse: true,
      items: {
        include: {
          product: true,
          productBatch: true,
        },
      },
      payments: true,
    },
  });

  if (!purchase) {
    throw createHttpError(
      409,
      "Select a valid received or partially returned purchase"
    );
  }

  const item = purchase.items.find((row) => row.id === normalizedPurchaseItemId);
  if (!item) {
    throw createHttpError(
      409,
      "Select a valid product line from the selected purchase"
    );
  }

  if (returnRow.supplierId && purchase.supplierId !== returnRow.supplierId) {
    throw createHttpError(
      409,
      "The selected purchase supplier does not match this legacy return"
    );
  }

  if (returnRow.productId && item.productId !== returnRow.productId) {
    throw createHttpError(
      409,
      "The selected purchase product does not match this legacy return"
    );
  }

  return { purchase, item };
};

const assertMatchingDuplicate = (existing, { returnId, requestHash }) => {
  if (existing.id !== returnId || existing.requestHash !== requestHash) {
    throw createHttpError(
      409,
      "This requestId was already used for a different purchase return"
    );
  }
};

const completePurchaseReturn = async ({
  companyId,
  userId,
  returnId,
  requestId,
  refundMethod,
  purchaseId,
  purchaseItemId,
  productBatchId,
}) => {
  const normalizedRequestId = String(requestId || "").trim();
  if (normalizedRequestId.length < 8 || normalizedRequestId.length > 120) {
    throw createHttpError(400, "A valid requestId is required");
  }

  const resolvedRefundMethod = normalizeRefundMethod(refundMethod);
  const normalizedPurchaseId = String(purchaseId || "").trim();
  const normalizedPurchaseItemId = String(purchaseItemId || "").trim();
  const normalizedProductBatchId = String(productBatchId || "").trim();
  const requestHash = makeRequestHash({
    returnId: String(returnId || "").trim(),
    refundMethod: resolvedRefundMethod,
    purchaseId: normalizedPurchaseId || null,
    purchaseItemId: normalizedPurchaseItemId || null,
    productBatchId: normalizedProductBatchId || null,
  });

  try {
    return await runSerializable(async (tx) => {
      const duplicate = await tx.purchaseReturn.findFirst({
        where: { companyId, requestId: normalizedRequestId },
        include: PURCHASE_RETURN_RESULT_INCLUDE,
      });

      if (duplicate) {
        assertMatchingDuplicate(duplicate, { returnId, requestHash });
        return { purchaseReturn: duplicate, duplicate: true };
      }

      const returnRow = await tx.purchaseReturn.findFirst({
        where: { id: returnId, companyId },
        include: PURCHASE_RETURN_RESULT_INCLUDE,
      });

      if (!returnRow) {
        throw createHttpError(404, "Purchase return not found");
      }

      if (returnRow.status === "COMPLETED") {
        if (
          returnRow.requestId === normalizedRequestId &&
          returnRow.requestHash === requestHash
        ) {
          return { purchaseReturn: returnRow, duplicate: true };
        }

        throw createHttpError(409, "This purchase return is already completed");
      }

      if (returnRow.status === "REJECTED") {
        throw createHttpError(409, "A rejected purchase return cannot be completed");
      }

      const { purchase, item } = await resolvePurchaseLink(tx, {
        companyId,
        returnRow,
        purchaseId: normalizedPurchaseId,
        purchaseItemId: normalizedPurchaseItemId,
      });

      if (!["RECEIVED", "PARTIALLY_RETURNED"].includes(purchase.status)) {
        throw createHttpError(
          409,
          "Only received or partially returned purchases can be returned"
        );
      }

      if (item.purchaseId !== purchase.id || item.productId !== returnRow.productId) {
        throw createHttpError(409, "Purchase return item linkage is invalid");
      }

      const quantity = Number(returnRow.quantity || 0);
      const returnedQuantity = Number(item.returnedQuantity || 0);
      const returnableQuantity = Math.max(
        Number(item.quantity || 0) - returnedQuantity,
        0
      );

      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw createHttpError(400, "Returned quantity must be a positive whole number");
      }

      if (quantity > returnableQuantity) {
        throw createHttpError(
          409,
          `Only ${returnableQuantity} item(s) remain returnable for this purchase line`
        );
      }

      const batch = await findBatchForReturn(tx, {
        companyId,
        purchase,
        item,
        returnRow,
        selectedProductBatchId: normalizedProductBatchId,
        quantity,
      });

      if (!batch) {
        throw createHttpError(409, "The original purchase batch could not be found");
      }

      if (Number(batch.quantity || 0) < quantity) {
        throw createHttpError(
          409,
          `Batch ${batch.batchNo} has only ${Number(batch.quantity || 0)} item(s) available`
        );
      }

      if (Number(item.product?.quantity || returnRow.product?.quantity || 0) < quantity) {
        throw createHttpError(409, "Current product stock is insufficient for this supplier return");
      }

      const unitCost = money(item.costPrice);
      const returnAmount = money(unitCost * quantity);
      const currentNetTotal = money(
        purchase.netTotalAmount ?? purchase.totalAmount
      );
      const currentPaidAmount = money(purchase.paidAmount);
      const currentDueAmount = money(purchase.dueAmount);

      if (returnAmount > currentNetTotal) {
        throw createHttpError(409, "Return amount exceeds the remaining purchase value");
      }

      const dueCreditAmount = money(Math.min(returnAmount, currentDueAmount));
      const cashRefundAmount = money(returnAmount - dueCreditAmount);
      const nextDueAmount = money(currentDueAmount - dueCreditAmount);
      const nextPaidAmount = money(currentPaidAmount - cashRefundAmount);
      const nextNetTotal = money(currentNetTotal - returnAmount);

      if (nextPaidAmount < 0) {
        throw createHttpError(409, "Purchase payment history cannot cover this refund");
      }

      const productClaim = await tx.product.updateMany({
        where: {
          id: item.productId,
          companyId,
          quantity: { gte: quantity },
        },
        data: { quantity: { decrement: quantity } },
      });
      if (productClaim.count !== 1) {
        throw createHttpError(409, "Product stock changed while processing the return");
      }

      const batchClaim = await tx.productBatch.updateMany({
        where: {
          id: batch.id,
          companyId,
          quantity: { gte: quantity },
        },
        data: { quantity: { decrement: quantity } },
      });
      if (batchClaim.count !== 1) {
        throw createHttpError(409, "Batch stock changed while processing the return");
      }

      const itemClaim = await tx.purchaseItem.updateMany({
        where: {
          id: item.id,
          purchaseId: purchase.id,
          returnedQuantity,
        },
        data: {
          returnedQuantity: { increment: quantity },
          productBatchId: batch.id,
        },
      });
      if (itemClaim.count !== 1) {
        throw createHttpError(409, "Purchase item changed while processing the return");
      }

      await tx.stockMovement.create({
        data: {
          companyId,
          productId: item.productId,
          productBatchId: batch.id,
          warehouseId: purchase.warehouseId,
          storeId: purchase.storeId,
          type: "RETURN_OUT",
          quantity,
          referenceNo: returnRow.returnNo,
          note: `Purchase return to supplier from batch ${batch.batchNo}`,
          createdById: userId,
        },
      });

      const allItemsReturned = purchase.items.every((purchaseItem) => {
        const nextReturned =
          purchaseItem.id === item.id
            ? Number(purchaseItem.returnedQuantity || 0) + quantity
            : Number(purchaseItem.returnedQuantity || 0);
        return nextReturned >= Number(purchaseItem.quantity || 0);
      });
      const nextStatus = allItemsReturned ? "RETURNED" : "PARTIALLY_RETURNED";

      const purchaseClaim = await tx.purchase.updateMany({
        where: {
          id: purchase.id,
          companyId,
          status: purchase.status,
          updatedAt: purchase.updatedAt,
        },
        data: {
          originalTotalAmount: purchase.originalTotalAmount ?? purchase.totalAmount,
          netTotalAmount: nextNetTotal,
          returnCreditTotal: { increment: returnAmount },
          paidAmount: nextPaidAmount,
          dueAmount: nextDueAmount,
          status: nextStatus,
        },
      });
      if (purchaseClaim.count !== 1) {
        throw createHttpError(409, "Purchase changed while processing the return");
      }

      const completedAt = new Date();
      await tx.purchaseReturn.update({
        where: { id: returnRow.id },
        data: {
          requestId: normalizedRequestId,
          requestHash,
          purchaseId: purchase.id,
          purchaseItemId: item.id,
          productBatchId: batch.id,
          purchaseOrderNo: purchase.referenceNo,
          supplierId: purchase.supplierId,
          productId: item.productId,
          unitCost,
          returnSubtotal: returnAmount,
          refundAmount: returnAmount,
          dueCreditAmount,
          cashRefundAmount,
          refundMethod: resolvedRefundMethod,
          status: "COMPLETED",
          completedById: userId,
          completedAt,
        },
      });

      if (cashRefundAmount > 0) {
        await tx.payment.create({
          data: {
            companyId,
            purchaseId: purchase.id,
            purchaseReturnId: returnRow.id,
            paymentMethod: resolvedRefundMethod,
            direction: "REFUND",
            amount: cashRefundAmount,
            referenceNo: `PURCHASE-RETURN-${returnRow.returnNo}`,
            status: "REFUNDED",
          },
        });
      }

      await tx.auditLog.create({
        data: {
          companyId,
          userId,
          module: "purchases",
          action: "PURCHASE_RETURN_COMPLETED",
          method: "POST",
          path: `/purchases/returns/${returnRow.id}/complete`,
          status: "SUCCESS",
          statusCode: 200,
          entityType: "PurchaseReturn",
          entityId: returnRow.id,
          description: `${quantity} item(s) returned to supplier from ${purchase.referenceNo}`,
          metadata: {
            requestId: normalizedRequestId,
            purchaseId: purchase.id,
            purchaseItemId: item.id,
            productBatchId: batch.id,
            quantity,
            unitCost,
            returnAmount,
            dueCreditAmount,
            cashRefundAmount,
            refundMethod: resolvedRefundMethod,
            nextNetTotal,
            nextPaidAmount,
            nextDueAmount,
            nextStatus,
          },
        },
      });

      const completed = await tx.purchaseReturn.findUnique({
        where: { id: returnRow.id },
        include: PURCHASE_RETURN_RESULT_INCLUDE,
      });

      return { purchaseReturn: completed, duplicate: false };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.purchaseReturn.findFirst({
        where: { companyId, requestId: normalizedRequestId },
        include: PURCHASE_RETURN_RESULT_INCLUDE,
      });

      if (duplicate) {
        assertMatchingDuplicate(duplicate, { returnId, requestHash });
        return { purchaseReturn: duplicate, duplicate: true };
      }
    }

    throw error;
  }
};

module.exports = {
  PURCHASE_RETURN_RESULT_INCLUDE,
  completePurchaseReturn,
  __private: {
    makeRequestHash,
    money,
    normalizeRefundMethod,
    resolvePurchaseLink,
    findBatchForReturn,
  },
};
