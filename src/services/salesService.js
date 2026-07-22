import api from "@/lib/api";

export const getSalesDashboard = async (params = {}) => {
  const response = await api.get("/sales/dashboard", { params });
  return response.data.data;
};

export const getSalesList = async (endpoint, params = {}) => {
  const response = await api.get(endpoint, { params });
  return response.data.data;
};

export const getSaleById = async (id) => {
  const response = await api.get(`/sales/${id}`);
  return response.data.data.sale;
};

export const updateSaleStatus = async (id, payload) => {
  const response = await api.patch(`/sales/${id}/status`, payload);
  return response.data.data.sale;
};

export const returnSale = async (id, payload) => {
  const response = await api.post(`/sales/${id}/return`, payload);
  return response.data.data.sale;
};
