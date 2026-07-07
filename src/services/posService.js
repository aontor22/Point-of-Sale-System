import api from "@/lib/api";

export const getPosOptions = async () => {
  const response = await api.get("/pos/options");
  return response.data.data;
};

export const getPosProducts = async (params = {}) => {
  const response = await api.get("/pos/products", { params });
  return response.data.data;
};

export const createPosOrder = async (payload) => {
  const response = await api.post("/pos/orders", payload);
  return response.data.data.sale;
};

export const createPosScanSession = async () => {
  const response = await api.post("/pos/scan-sessions");
  return response.data.data.session;
};

export const getPosScanSession = async (sessionId) => {
  const response = await api.get(`/pos/scan-sessions/${sessionId}`);
  return response.data.data.session;
};

export const closePosScanSession = async (sessionId) => {
  if (!sessionId) return null;
  const response = await api.delete(`/pos/scan-sessions/${sessionId}`);
  return response.data;
};

export const sendPosRemoteScan = async (sessionId, payload) => {
  const response = await api.post(`/pos/scan-sessions/${sessionId}/scans`, payload);
  return response.data.data.scan;
};
