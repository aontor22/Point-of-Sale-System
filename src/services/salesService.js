import api from "@/lib/api";

export const getSalesDashboard = async () => {
  const response = await api.get("/sales/dashboard");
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