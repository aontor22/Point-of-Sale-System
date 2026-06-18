import api from "@/lib/api";

export const getAdminDashboard = async (params = {}) => {
  const response = await api.get("/dashboard/admin", { params });
  return response.data.data;
};

export const getAdminDashboard2 = async (params = {}) => {
  const response = await api.get("/dashboard/admin2", { params });
  return response.data.data;
};

export const sendPlanReminder = async (companyId) => {
  const response = await api.post(`/dashboard/admin2/${companyId}/reminder`);
  return response.data;
};

export const sendAdminDashboardReminder = async (companyId, payload = {}) => {
  const response = await api.post(
    `/dashboard/admin2/${companyId}/reminder`,
    payload
  );

  return response.data;
};
