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
    headers: {
      "Content-Type": "multipart/form-data",
    },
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