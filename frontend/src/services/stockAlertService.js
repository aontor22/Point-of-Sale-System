import api from "@/lib/api";

export const getStockAlertOptions = async () => {
  const response = await api.get("/stock-alert-settings/options");
  return response.data.data;
};

export const getStockAlertSettings = async (params = {}) => {
  const response = await api.get("/stock-alert-settings", { params });
  return response.data.data;
};

export const updateStockAlertSetting = async (id, payload) => {
  const response = await api.put(`/stock-alert-settings/${id}`, payload);
  return response.data.data.setting;
};
export const generateStockNotifications = async () => {
  const response = await api.post("/stock-alert-settings/generate-notifications");
  return response.data.data;
};
