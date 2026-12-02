import api from "@/lib/api";

export const getSuperAdminDashboard = async () => {
  const response = await api.get("/super-admin/dashboard");
  return response.data.data;
};

export const getSuperAdminCompanies = async (params = {}) => {
  const response = await api.get("/super-admin/companies", { params });
  return response.data.data;
};


export const createSuperAdminCompany = async (payload) => {
  const response = await api.post("/super-admin/companies", payload);
  return response.data.data;
};

export const updateSuperAdminCompany = async (id, payload) => {
  const response = await api.put(`/super-admin/companies/${id}`, payload);
  return response.data.data;
};

export const updateSuperAdminCompanyLifecycle = async (id, action) => {
  const response = await api.patch(`/super-admin/companies/${id}/lifecycle`, { action });
  return response.data.data;
};

export const resetSuperAdminCompanyOwnerPassword = async (id, payload = {}) => {
  const response = await api.post(`/super-admin/companies/${id}/owner/reset-password`, payload);
  return response.data.data;
};

export const transferSuperAdminCompanyOwnership = async (id, payload) => {
  const response = await api.put(`/super-admin/companies/${id}/owner`, payload);
  return response.data.data;
};

export const deleteSuperAdminCompany = async (id) => {
  const response = await api.delete(`/super-admin/companies/${id}`);
  return response.data;
};

export const getSuperAdminSubscriptions = async (params = {}) => {
  const response = await api.get("/super-admin/subscriptions", { params });
  return response.data.data;
};

export const activateSuperAdminSubscription = async (id, payload = {}) => {
  const response = await api.post(`/super-admin/subscriptions/${id}/activate`, payload);
  return response.data.data;
};

export const renewSuperAdminSubscription = async (id, payload = {}) => {
  const response = await api.post(`/super-admin/subscriptions/${id}/renew`, payload);
  return response.data.data;
};

export const cancelSuperAdminSubscription = async (id, payload = {}) => {
  const response = await api.patch(`/super-admin/subscriptions/${id}/cancel`, payload);
  return response.data.data;
};

export const reconcileSuperAdminSubscriptions = async () => {
  const response = await api.post("/super-admin/subscriptions/reconcile");
  return response.data.data;
};

export const getSuperAdminPackages = async (params = {}) => {
  const response = await api.get("/super-admin/packages", { params });
  return response.data.data;
};

export const createSuperAdminPackage = async (payload) => {
  const response = await api.post("/super-admin/packages", payload);
  return response.data.data.item;
};

export const updateSuperAdminPackage = async (id, payload) => {
  const response = await api.put(`/super-admin/packages/${id}`, payload);
  return response.data.data.item;
};

export const deleteSuperAdminPackage = async (id) => {
  const response = await api.delete(`/super-admin/packages/${id}`);
  return response.data;
};

export const getSuperAdminDomains = async (params = {}) => {
  const response = await api.get("/super-admin/domains", { params });
  return response.data.data;
};

export const createSuperAdminDomain = async (payload) => {
  const response = await api.post("/super-admin/domains", payload);
  return response.data.data.item;
};

export const updateSuperAdminDomain = async (id, payload) => {
  const response = await api.put(`/super-admin/domains/${id}`, payload);
  return response.data.data.item;
};

export const deleteSuperAdminDomain = async (id) => {
  const response = await api.delete(`/super-admin/domains/${id}`);
  return response.data;
};

export const getSuperAdminTransactions = async (params = {}) => {
  const response = await api.get("/super-admin/transactions", { params });
  return response.data.data;
};

export const createSuperAdminTransaction = async (payload) => {
  const response = await api.post("/super-admin/transactions", payload);
  return response.data.data.item;
};

export const updateSuperAdminTransaction = async (id, payload) => {
  const response = await api.put(`/super-admin/transactions/${id}`, payload);
  return response.data.data.item;
};

export const deleteSuperAdminTransaction = async (id) => {
  const response = await api.delete(`/super-admin/transactions/${id}`);
  return response.data;
};

export const getSuperAdminOverview = async () => {
  const response = await api.get("/super-admin/overview");
  return response.data.data;
};

export const getSuperAdminActivityLog = async (params = {}) => {
  const response = await api.get("/super-admin/activity-log", { params });
  return response.data.data;
};

export const deleteSuperAdminActivityLog = async (id) => {
  const response = await api.delete(`/super-admin/activity-log/${id}`);
  return response.data;
};

export const getSuperAdminReports = async (params = {}) => {
  const response = await api.get("/super-admin/reports", { params });
  return response.data.data;
};

export const getSuperAdminCompanyReport = async (id, params = {}) => {
  const response = await api.get(`/super-admin/reports/companies/${id}`, { params });
  return response.data.data;
};

export const exportSuperAdminReportCsv = async (params = {}) => {
  const response = await api.get("/super-admin/reports/export", {
    params,
    responseType: "blob",
  });
  const disposition = response.headers?.["content-disposition"] || "";
  const match = disposition.match(/filename="?([^";]+)"?/i);
  return {
    blob: response.data,
    fileName: match?.[1] || "super-admin-report.csv",
  };
};
