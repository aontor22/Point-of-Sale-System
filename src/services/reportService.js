import api from "@/lib/api";

export const getReportData = async (reportKey, params = {}) => {
  const response = await api.get(`/reports/${reportKey}`, { params });
  return response.data.data;
};
