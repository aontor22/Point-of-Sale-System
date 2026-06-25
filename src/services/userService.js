import api from "@/lib/api";

export const getUsers = async (params = {}) => {
  const response = await api.get("/users", { params });
  return response.data.data;
};

export const getUserById = async (id) => {
  const response = await api.get(`/users/${id}`);
  return response.data.data.user;
};

export const createUser = async (payload) => {
  const response = await api.post("/users", payload);
  return response.data.data.user;
};

export const updateUser = async (id, payload) => {
  const response = await api.put(`/users/${id}`, payload);
  return response.data.data.user;
};

export const deleteUser = async (id) => {
  const response = await api.delete(`/users/${id}`);
  return response.data;
};
