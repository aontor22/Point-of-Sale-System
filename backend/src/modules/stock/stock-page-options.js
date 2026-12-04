// Keep inventory lookups separate from the Product Create permission.
async function getStockPageOptions(db, companyId, mode) {
  if (!companyId) throw Object.assign(new Error("Company context required"), { statusCode: 403 });
  if (!['manage', 'batches'].includes(mode)) throw Object.assign(new Error("Invalid stock options mode"), { statusCode: 400 });
  const locationQuery = { where: { companyId }, orderBy: { createdAt: 'desc' }, take: 100, select: { id: true, name: true } };
  const [warehouses, stores, choices] = await Promise.all([
    db.warehouse.findMany(locationQuery),
    db.store.findMany(locationQuery),
    mode === 'manage' ? db.category.findMany(locationQuery) : db.product.findMany({
      where: { companyId, status: true }, orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: { id: true, name: true, sku: true, costPrice: true, price: true },
    }),
  ]);
  return { warehouses, stores, [mode === 'manage' ? 'categories' : 'products']: choices };
}
module.exports = { getStockPageOptions };
