import api from "@/lib/api";

export const getRoles = async (params = {}) => {
  const response = await api.get("/roles", { params });
  return response.data.data;
};

export const getRoleById = async (id) => {
  const response = await api.get(`/roles/${id}`);
  return response.data.data.role;
};

export const getPermissions = async () => {
  const response = await api.get("/roles/permissions");
  return response.data.data;
};

export const createRole = async (payload) => {
  const response = await api.post("/roles", payload);
  return response.data.data.role;
};

export const updateRole = async (id, payload) => {
  const response = await api.put(`/roles/${id}`, payload);
  return response.data.data.role;
};

export const deleteRole = async (id) => {
  const response = await api.delete(`/roles/${id}`);
  return response.data;
};

export const cloneRole = async (id, payload = {}) => {
  const response = await api.post(`/roles/${id}/clone`, payload);
  return response.data.data.role;
};
