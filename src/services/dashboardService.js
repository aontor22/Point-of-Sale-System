import api from "@/lib/api";

export const getAdminDashboard2 = async (params = {}) => {
  const response = await api.get("/dashboard/admin2", { params });
  return response.data.data;
};
