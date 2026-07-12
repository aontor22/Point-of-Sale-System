import api from "@/lib/api";

export const getAuditLogs = async (params = {}) => {
  const response = await api.get("/audit-logs", { params });
  return response.data.data;
};

export const deleteAuditLog = async (id) => {
  const response = await api.delete(`/audit-logs/${id}`);
  return response.data;
};

export const pruneAuditLogs = async (olderThanDays = 90) => {
  const response = await api.post("/audit-logs/prune", { olderThanDays });
  return response.data.data;
};
