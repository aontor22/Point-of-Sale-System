import axios from "axios";
import api, { getApiBaseUrl } from "@/lib/api";

const POS_READ_TIMEOUT_MS = 15000;

export const getPosOptions = async (options = {}) => {
  const response = await api.get("/pos/options", {
    signal: options.signal,
    timeout: POS_READ_TIMEOUT_MS,
  });
  return response.data.data;
};

export const getPosProducts = async (params = {}, options = {}) => {
  const response = await api.get("/pos/products", {
    params,
    signal: options.signal,
    timeout: POS_READ_TIMEOUT_MS,
  });
  return response.data.data;
};

export const createPosOrder = async (payload) => {
  const response = await api.post("/pos/orders", payload);
  return response.data.data.sale;
};

export const previewPosPromotions = async (payload) => {
  const response = await api.post("/pos/promotions/preview", payload);
  return response.data.data.pricing;
};

export const createPosScanSession = async (expectedOwner) => {
  const response = await api.post("/pos/scan-sessions", { expectedOwner });
  return response.data.data.session;
};

export const getPosScanSession = async (sessionId) => {
  const response = await api.get(`/pos/scan-sessions/${sessionId}`, {
    timeout: POS_READ_TIMEOUT_MS,
    params: { _t: Date.now() },
    headers: {
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
    },
  });
  return response.data.data.session;
};

export const closePosScanSession = async (sessionId) => {
  if (!sessionId) return null;
  const response = await api.delete(`/pos/scan-sessions/${sessionId}`);
  return response.data;
};

export const sendPosRemoteScan = async (sessionId, payload) => {
  // Phone scanner is a public token-based endpoint. Use a clean axios request here
  // so stale login tokens/interceptors from the phone browser cannot block scan delivery.
  const apiBaseUrl = getApiBaseUrl();
  const url = `${apiBaseUrl}/pos/scan-sessions/${sessionId}/scans`;
  const response = await axios.post(url, payload, {
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-cache",
      Pragma: "no-cache",
    },
  });
  return response.data.data.scan;
};
