import api from "@/lib/api";

export const getAllSettings = async (params = {}) => {
  const response = await api.get("/settings", { params });
  return response.data.data;
};

export const getSettingsPage = async (section, page, requestConfig = {}) => {
  const response = await api.get(`/settings/${section}/${page}`, requestConfig);
  return response.data.data;
};

export const getRuntimeSettingsPage = async (section, page, requestConfig = {}) => {
  const response = await api.get(`/settings/runtime/${section}/${page}`, requestConfig);
  return response.data.data;
};

export const getPublicWebsiteSettings = async () => {
  const companyId = String(import.meta.env.VITE_PUBLIC_COMPANY_ID || "").trim();
  const response = await api.get("/settings/public/website", {
    params: companyId ? { companyId } : {},
    withCredentials: false,
  });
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

export const testSettingsEmail = async (testEmail = "") => {
  const response = await api.post("/settings/system/email/test", {
    ...(testEmail ? { testEmail } : {}),
  });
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
