import api from "@/lib/api";

export const getPurchaseOptions = async () => {
  const response = await api.get("/purchases/options");
  return response.data.data;
};

export const getPurchaseOrderOptions = async () => {
  const response = await api.get("/purchases/orders/options");
  return response.data.data;
};

export const getPurchaseReturnOptions = async () => {
  const response = await api.get("/purchases/returns/options");
  return response.data.data;
};

export const getPurchases = async (params = {}) => {
  const response = await api.get("/purchases", { params });
  return response.data.data;
};

export const createPurchase = async (payload) => {
  const response = await api.post("/purchases", payload);
  return response.data.data;
};

export const updatePurchase = async (id, payload) => {
  const response = await api.put(`/purchases/${id}`, payload);
  return response.data.data;
};

export const deletePurchase = async (id) => {
  const response = await api.delete(`/purchases/${id}`);
  return response.data;
};

export const getPurchaseOrders = async (params = {}) => {
  const response = await api.get("/purchases/orders", { params });
  return response.data.data;
};

export const createPurchaseOrder = async (payload) => {
  const response = await api.post("/purchases/orders", payload);
  return response.data.data;
};

export const updatePurchaseOrder = async (id, payload) => {
  const response = await api.put(`/purchases/orders/${id}`, payload);
  return response.data.data;
};

export const deletePurchaseOrder = async (id) => {
  const response = await api.delete(`/purchases/orders/${id}`);
  return response.data;
};

export const getPurchaseReturns = async (params = {}) => {
  const response = await api.get("/purchases/returns", { params });
  return response.data.data;
};

export const createPurchaseReturn = async (payload) => {
  const response = await api.post("/purchases/returns", payload);
  return response.data.data;
};

export const updatePurchaseReturn = async (id, payload) => {
  const response = await api.put(`/purchases/returns/${id}`, payload);
  return response.data.data;
};

export const completePurchaseReturn = async (id, payload) => {
  const response = await api.post(
    `/purchases/returns/${id}/complete`,
    payload
  );
  return response.data.data;
};

export const deletePurchaseReturn = async (id) => {
  const response = await api.delete(`/purchases/returns/${id}`);
  return response.data;
};
