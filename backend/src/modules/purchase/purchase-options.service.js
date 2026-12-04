"use strict";
const { hasPermission } = require("../../middleware/permission.middleware");

const supplierChoices = (db, companyId) => db.supplier.findMany({
  where: { companyId }, orderBy: { name: "asc" },
  select: { id: true, code: true, name: true, status: true },
});

async function purchaseOrderOptions(db, actor) {
  return { suppliers: await supplierChoices(db, actor.companyId) };
}

async function purchaseReturnOptions(db, actor) {
  const companyId = actor.companyId;
  const canWrite = ["create", "update", "complete"].some(action =>
    hasPermission(actor, `purchases.returns.${action}`));
  const suppliers = await supplierChoices(db, companyId);
  // Return readers need supplier filters, not a catalogue of unrelated received purchases.
  if (!canWrite) return { suppliers, products: [], purchases: [], productBatches: [], purchaseOrders: [] };
  const [products, purchases, productBatches] = await Promise.all([
    db.product.findMany({ where: { companyId }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.purchase.findMany({
      where: { companyId, status: { in: ["RECEIVED", "PARTIALLY_RETURNED"] } },
      orderBy: { createdAt: "desc" },
      select: {
        id: true, referenceNo: true, supplierId: true, storeId: true, warehouseId: true,
        status: true, createdAt: true,
        items: { select: {
          id: true, productId: true, productBatchId: true, batchNo: true,
          quantity: true, returnedQuantity: true, costPrice: true,
          product: { select: { id: true, name: true, sku: true } },
          productBatch: { select: { id: true, batchNo: true, quantity: true } },
        } },
      },
    }),
    // Batch choices are needed only to complete a return, including legacy return repair.
    hasPermission(actor, "purchases.returns.complete") ? db.productBatch.findMany({
      where: { companyId, status: true, quantity: { gt: 0 } },
      orderBy: [{ expiryDate: "asc" }, { createdAt: "asc" }],
      select: { id: true, productId: true, storeId: true, warehouseId: true, batchNo: true, quantity: true, expiryDate: true },
    }) : [],
  ]);
  return {
    suppliers, products, purchaseOrders: [],
    purchases: purchases.map(purchase => ({ ...purchase, items: purchase.items.map(item => ({
      ...item, quantity: Number(item.quantity || 0), returnedQuantity: Number(item.returnedQuantity || 0),
      returnableQuantity: Math.max(Number(item.quantity || 0) - Number(item.returnedQuantity || 0), 0),
      costPrice: Number(item.costPrice || 0),
    })) })),
    productBatches: productBatches.map(batch => ({ ...batch, quantity: Number(batch.quantity || 0) })),
  };
}

module.exports = { purchaseOrderOptions, purchaseReturnOptions };
