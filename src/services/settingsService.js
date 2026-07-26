import api from "@/lib/api";

export const getAllSettings = async (params = {}) => {
  const response = await api.get("/settings", { params });
  return response.data.data;
};

export const getSettingsPage = async (section, page) => {
  const response = await api.get(`/settings/${section}/${page}`);
  return response.data.data;
};

export const updateSettingsPage = async (section, page, payload) => {
  const response = await api.put(`/settings/${section}/${page}`, payload);
  return response.data.data;
};

export const resetSettingsPage = async (section, page) => {
  const response = await api.delete(`/settings/${section}/${page}`);
  return response.data.data;
};

export const getCloudinaryUsage = async ({ refresh = false, companyId = "", signal } = {}) => {
  const response = await api.get("/settings/cloudinary/usage", {
    params: {
      ...(refresh ? { refresh: true } : {}),
      ...(companyId ? { companyId } : {}),
    },
    signal,
    timeout: 20000,
  });
  return response.data.data;
};
