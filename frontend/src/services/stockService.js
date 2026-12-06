import api from "@/lib/api";

export const getStockIntegrityReport = async () => {
  const response = await api.get("/stock/integrity");
  return response.data.data;
};

export const getManageStockOptions = async () => {
  const response = await api.get("/stock/manage/options");
  return response.data.data;
};

export const getStockBatchOptions = async () => {
  const response = await api.get("/stock/batches/options");
  return response.data.data;
};

export const getManageStock = async (params = {}) => {
  const response = await api.get("/stock/manage", { params });
  return response.data.data;
};

export const createManageStock = async (payload) => {
  const response = await api.post("/stock/manage", payload);
  return response.data.data.product;
};

export const updateManageStock = async (id, payload) => {
  const response = await api.put(`/stock/manage/${id}`, payload);
  return response.data.data.product;
};

export const deleteManageStock = async (id) => {
  const response = await api.delete(`/stock/manage/${id}`);
  return response.data;
};

export const getStockAdjustmentOptions = async () => {
  const response = await api.get("/stock/adjustments/options");
  return response.data.data;
};

export const getStockTransferOptions = async () => {
  const response = await api.get("/stock/transfers/options");
  return response.data.data;
};

export const getStockAdjustments = async (params = {}) => {
  const response = await api.get("/stock/adjustments", { params });
  return response.data.data;
};

export const createStockAdjustment = async (payload) => {
  const response = await api.post("/stock/adjustments", payload);
  return response.data.data.adjustment;
};

export const updateStockAdjustment = async (id, payload) => {
  const response = await api.put(`/stock/adjustments/${id}`, payload);
  return response.data.data.adjustment;
};

export const deleteStockAdjustment = async (id) => {
  const response = await api.delete(`/stock/adjustments/${id}`);
  return response.data;
};

export const getStockTransfers = async (params = {}) => {
  const response = await api.get("/stock/transfers", { params });
  return response.data.data;
};

export const createStockTransfer = async (payload) => {
  const response = await api.post("/stock/transfers", payload);
  return response.data.data.transfer;
};

export const updateStockTransfer = async (id, payload) => {
  const response = await api.put(`/stock/transfers/${id}`, payload);
  return response.data.data.transfer;
};

export const deleteStockTransfer = async (id) => {
  const response = await api.delete(`/stock/transfers/${id}`);
  return response.data;
};

export const getStockValuationOptions = async () => {
  const response = await api.get("/stock/valuation/options");
  return response.data.data;
};

export const getStockValuation = async (params = {}) => {
  const response = await api.get("/stock/valuation", { params });
  return response.data.data;
};

export const createStockValuation = async (payload) => {
  const response = await api.post("/stock/valuation", payload);
  return response.data.data.product;
};

export const updateStockValuation = async (id, payload) => {
  const response = await api.put(`/stock/valuation/${id}`, payload);
  return response.data.data.product;
};

export const revalueStockValuation = async (id, payload) => {
  const response = await api.post(`/stock/valuation/${id}/revalue`, payload);
  return response.data.data;
};

export const deleteStockValuation = async (id) => {
  const response = await api.delete(`/stock/valuation/${id}`);
  return response.data;
};

const importStockProducts = async (formData) => {
  const response = await api.post("/products/import", formData, {
    timeout: 60000,
  });
  return response.data;
};

export const importManageStock = importStockProducts;
export const importStockValuation = importStockProducts;

export const getStockBatches = async (params = {}) => {
  const response = await api.get("/stock/batches", { params });
  return response.data.data;
};

export const getExpiringStockBatches = async (params = {}) => {
  const response = await api.get("/stock/batches/expiring", { params });
  return response.data.data;
};

export const createStockBatch = async (payload) => {
  const response = await api.post("/stock/batches", payload);
  return response.data.data.batch;
};

export const updateStockBatch = async (id, payload) => {
  const response = await api.put(`/stock/batches/${id}`, payload);
  return response.data.data.batch;
};

export const deleteStockBatch = async (id) => {
  const response = await api.delete(`/stock/batches/${id}`);
  return response.data;
};
