import api from "@/lib/api";

export const getDeleteAccountRequests = async (params = {}) => {
  const response = await api.get("/delete-account-requests", { params });
  return response.data.data;
};

export const getDeleteAccountRequestById = async (id) => {
  const response = await api.get(`/delete-account-requests/${id}`);
  return response.data.data.request;
};

export const createDeleteAccountRequest = async (payload) => {
  const response = await api.post("/delete-account-requests", payload);
  return response.data.data.request;
};

export const updateDeleteAccountRequestStatus = async (id, payload) => {
  const response = await api.put(`/delete-account-requests/${id}/status`, payload);
  return response.data.data.request;
};

export const deleteDeleteAccountRequest = async (id) => {
  const response = await api.delete(`/delete-account-requests/${id}`);
  return response.data;
};

export const getDeletionRequestUserOptions = async () => {
  const response = await api.get("/delete-account-requests/options");
  return response.data.data;
};
