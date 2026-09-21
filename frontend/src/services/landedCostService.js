import api from "@/lib/api";

const requestId = (prefix) => {
  const value =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}:${value}`;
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

export const getLandedCostOptions = async () =>
  (await api.get("/purchases/landed-costs/options")).data.data;

export const getLandedCosts = async (params = {}) =>
  (await api.get("/purchases/landed-costs", { params })).data.data;

export const getLandedCost = async (id) =>
  (await api.get(`/purchases/landed-costs/${id}`)).data.data;

export const createLandedCost = async (payload) => {
  const storageKey = `landed-cost-create:${payload.purchaseId || "new"}`;
  const idempotencyKey = getStableRequestId(
    storageKey,
    "LANDED-COST-CREATE",
    payload.requestId
  );
  const response = await api.post(
    "/purchases/landed-costs",
    { ...payload, requestId: idempotencyKey },
    { headers: { "Idempotency-Key": idempotencyKey } }
  );
  clearStableRequestId(storageKey);
  return response.data.data;
};

export const updateLandedCost = async (id, payload) =>
  (await api.put(`/purchases/landed-costs/${id}`, payload)).data.data;

export const postLandedCost = async (id, providedRequestId = "") => {
  const storageKey = `landed-cost-post:${id}`;
  const idempotencyKey = getStableRequestId(
    storageKey,
    "LANDED-COST-POST",
    providedRequestId
  );
  const response = await api.post(
    `/purchases/landed-costs/${id}/post`,
    { requestId: idempotencyKey },
    { headers: { "Idempotency-Key": idempotencyKey } }
  );
  clearStableRequestId(storageKey);
  return response.data.data;
};

export const cancelLandedCost = async (id, cancellationNote) =>
  (
    await api.post(`/purchases/landed-costs/${id}/cancel`, {
      cancellationNote,
    })
  ).data.data;

export const deleteLandedCost = async (id) =>
  (await api.delete(`/purchases/landed-costs/${id}`)).data.data;

export const exportLandedCost = async (id, format = "xlsx") => {
  const response = await api.get(`/purchases/landed-costs/${id}/export`, {
    params: { format },
    responseType: "blob",
    timeout: 60000,
  });
  return {
    blob: response.data,
    disposition: response.headers?.["content-disposition"] || "",
  };
};
