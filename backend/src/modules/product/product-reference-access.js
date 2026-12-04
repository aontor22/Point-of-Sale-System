// Narrow tenant-scoped lookup and relationship validation for product operations.
const referenceFields = {
  store: { id: true, name: true }, warehouse: { id: true, name: true },
  category: { id: true, name: true }, subCategory: { id: true, name: true, categoryId: true },
  brand: { id: true, name: true }, unit: { id: true, name: true, shortName: true },
  warranty: { id: true, name: true, duration: true },
};
const requireCompany = (companyId) => {
  if (!companyId) throw Object.assign(new Error("Company context required"), { statusCode: 403 });
};
const getReferenceChoices = (db, companyId, model, take) => {
  requireCompany(companyId);
  return db[model].findMany({ where: { companyId }, orderBy: { createdAt: "desc" }, take, select: referenceFields[model] });
};
const getProductReferenceOptions = async (db, companyId, mode) => {
  requireCompany(companyId);
  if (!["list", "create"].includes(mode)) throw Object.assign(new Error("Invalid options mode"), { statusCode: 400 });
  const models = mode === "create" ? Object.keys(referenceFields) : ["category", "brand", "unit"];
  const plural = { category: "categories", subCategory: "subCategories", warranty: "warranties" };
  const result = await Promise.all(models.map(model => getReferenceChoices(db, companyId, model, mode === "create" ? 100 : 1000)));
  return Object.fromEntries(models.map((model, i) => [plural[model] || `${model}s`, result[i]]));
};
const validateProductReferences = async (db, companyId, references) => {
  requireCompany(companyId);
  await Promise.all(Object.entries(references).filter(([, id]) => id != null && id !== "").map(async ([model, id]) => {
    if (!referenceFields[model]) throw new Error("Unsupported reference model");
    const record = await db[model].findFirst({ where: { id, companyId }, select: { id: true } });
    if (!record) throw Object.assign(new Error(`${model} was not found in your company`), { statusCode: 400 });
  }));
};
module.exports = { getReferenceChoices, getProductReferenceOptions, validateProductReferences };
