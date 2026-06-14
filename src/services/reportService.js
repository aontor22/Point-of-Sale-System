import api from "@/lib/api";

export const getReportOptions = async () => {
  const response = await api.get("/reports/options");
  return response.data.data;
};

export const getReportData = async (reportKey, params = {}) => {
  const response = await api.get(`/reports/${reportKey}`, { params });
  return response.data.data;
};
