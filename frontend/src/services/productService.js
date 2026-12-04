import api from "@/lib/api";

export const getProducts = async (params = {}) => {
  const response = await api.get("/products", { params });
  return response.data.data;
};

export const createProduct = async (payload) => {
  const response = await api.post("/products", payload, {
    headers:
      payload instanceof FormData
        ? { "Content-Type": "multipart/form-data" }
        : {},
  });

  return response.data.data.product;
};

export const updateProduct = async (id, payload) => {
  const response = await api.put(`/products/${id}`, payload, {
    headers:
      payload instanceof FormData
        ? { "Content-Type": "multipart/form-data" }
        : {},
  });

  return response.data.data.product;
};

export const deleteProduct = async (id) => {
  const response = await api.delete(`/products/${id}`);
  return response.data;
};

export const importProducts = async (formData) => {
  const response = await api.post("/products/import", formData, {
    timeout: 60000,
  });

  return response.data;
};

export const previewProductImport = async (formData) => {
  const response = await api.post("/products/import/preview", formData, {
    timeout: 60000,
  });

  return response.data.data;
};

export const downloadProductImportTemplate = async () => {
  const response = await api.get("/products/import/template", {
    responseType: "blob",
  });

  return response.data;
};

export const downloadProductImportErrorReport = async (payload = {}) => {
  const response = await api.post("/products/import/error-report", payload, {
    responseType: "blob",
  });

  return response.data;
};

export const generateProductSku = async () => {
  const response = await api.get("/products/generate/sku");
  return response.data.data.sku;
};

export const generateProductItemCode = async () => {
  const response = await api.get("/products/generate/item-code");
  return response.data.data.itemCode;
};

export const getBarcodeQrOptions = async (mode) => {
  const response = await api.get("/products/barcode-qr/options", { params: { mode } });
  return response.data.data;
};

export const getBarcodeQrProducts = async (params = {}) => {
  const response = await api.get("/products/barcode-qr/products", { params });
  return response.data.data;
};

export const getExpiredProducts = async (params = {}) => {
  const response = await api.get("/products/reports/expired", { params });
  return response.data.data;
};

export const getLowStockProducts = async (params = {}) => {
  const response = await api.get("/products/reports/low-stock", { params });
  return response.data.data;
};

export const getLowStockOptions = async () => {
  const response = await api.get("/products/reports/low-stock/options");
  return response.data.data;
};

export const getCreateProductOptions = async () => {
  const [
    stores,
    warehouses,
    categories,
    subCategories,
    brands,
    units,
    warranties,
  ] = await Promise.all([
    api.get("/stores", { params: { limit: 100 } }),
    api.get("/warehouses", { params: { limit: 100 } }),
    api.get("/categories", { params: { limit: 100 } }),
    api.get("/sub-categories", { params: { limit: 100 } }),
    api.get("/brands", { params: { limit: 100 } }),
    api.get("/units", { params: { limit: 100 } }),
    api.get("/warranties", { params: { limit: 100 } }),
  ]);

  return {
    stores: stores.data.data.stores || [],
    warehouses: warehouses.data.data.warehouses || [],
    categories: categories.data.data.categories || [],
    subCategories:
      subCategories.data.data.subCategories ||
      subCategories.data.data.subcategories ||
      [],
    brands: brands.data.data.brands || [],
    units: units.data.data.units || [],
    warranties: warranties.data.data.warranties || [],
  };
};
