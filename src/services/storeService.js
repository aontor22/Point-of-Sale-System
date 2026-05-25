import api from "../lib/api";

export const getStores = async (params = {}) => {
  const response = await api.get("/stores", { params });
  return response.data.data;
};

export const getStoreById = async (id) => {
  const response = await api.get(`/stores/${id}`);
  return response.data.data.store;
};

export const createStore = async (payload) => {
  const response = await api.post("/stores", payload);
  return response.data.data.store;
};

export const updateStore = async (id, payload) => {
  const response = await api.put(`/stores/${id}`, payload);
  return response.data.data.store;
};

export const deleteStore = async (id) => {
  const response = await api.delete(`/stores/${id}`);
  return response.data;
};