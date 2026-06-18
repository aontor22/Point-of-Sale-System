import api from "@/lib/api";

export const getAdminDashboard2 = async (params = {}) => {
  const response = await api.get("/dashboard/admin2", { params });
  return response.data.data;
};

export const sendAdminDashboardReminder = async (companyId) => {
  const response = await api.post(`/dashboard/admin2/${companyId}/reminder`);
  return response.data;
};
