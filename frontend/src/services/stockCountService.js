import api from "@/lib/api";

const requestId = (prefix) => {
  const value =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}:${value}`;
};

const hashText = (value) => {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
};

const getSessionStorage = () => {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch (_error) {
    return null;
  }
};

const getStableRequestId = (storageKey, prefix, provided = "") => {
  if (provided) return provided;
  const storage = getSessionStorage();
  const existing = storage?.getItem(storageKey);
  if (existing) return existing;
  const generated = requestId(prefix);
  storage?.setItem(storageKey, generated);
  return generated;
};

const clearStableRequestId = (storageKey) => {
  getSessionStorage()?.removeItem(storageKey);
};

export const getStockCountOptions = async () =>
  (await api.get("/stock/counts/options")).data.data;

export const getStockCounts = async (params = {}) =>
  (await api.get("/stock/counts", { params })).data.data;

export const getStockCount = async (id, params = {}) =>
  (await api.get(`/stock/counts/${id}`, { params })).data.data;

export const createStockCount = async (payload) => {
  const fingerprint = JSON.stringify({
    warehouseId: payload.warehouseId || "",
    storeId: payload.storeId || "",
    notes: String(payload.notes || "").trim(),
  });
  const storageKey = `stock-count-create:${hashText(fingerprint)}`;
  const stableRequestId = getStableRequestId(
    storageKey,
    "STOCK-COUNT-CREATE",
    payload.requestId
  );
  const response = await api.post("/stock/counts", {
    ...payload,
    requestId: stableRequestId,
  });
  clearStableRequestId(storageKey);
  return response.data.data;
};

export const startStockCount = async (id) =>
  (await api.post(`/stock/counts/${id}/start`)).data.data;

export const addStockCountItem = async (id, payload) =>
  (await api.post(`/stock/counts/${id}/items`, payload)).data.data;

export const updateStockCountItem = async (id, itemId, payload) =>
  (await api.put(`/stock/counts/${id}/items/${itemId}`, payload)).data.data;

export const scanStockCountItem = async (id, payload) =>
  (await api.post(`/stock/counts/${id}/scan`, payload)).data.data;

export const submitStockCount = async (id) =>
  (await api.post(`/stock/counts/${id}/submit`)).data.data;

export const approveStockCount = async (id, reviewerNote = "") =>
  (await api.post(`/stock/counts/${id}/approve`, { reviewerNote })).data.data;

export const reopenStockCount = async (id, reviewerNote) =>
  (await api.post(`/stock/counts/${id}/reopen`, { reviewerNote })).data.data;

export const cancelStockCount = async (id, note) =>
  (await api.post(`/stock/counts/${id}/cancel`, { note })).data.data;

export const postStockCount = async (id, existingRequestId = "") => {
  const storageKey = `stock-count-post:${id}`;
  const idempotencyKey = getStableRequestId(
    storageKey,
    "STOCK-COUNT-POST",
    existingRequestId
  );
  const response = await api.post(
    `/stock/counts/${id}/post`,
    { requestId: idempotencyKey },
    { headers: { "Idempotency-Key": idempotencyKey } }
  );
  clearStableRequestId(storageKey);
  return response.data.data;
};

export const exportStockCount = async (id, format = "xlsx") => {
  const response = await api.get(`/stock/counts/${id}/export`, {
    params: { format },
    responseType: "blob",
    timeout: 60000,
  });
  return {
    blob: response.data,
    disposition: response.headers?.["content-disposition"] || "",
  };
};
