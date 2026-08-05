import api from "@/lib/api";

const requestId = (prefix) => {
  const value =
    typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}:${value}`;
};

const storage = () => {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
};

const stableRequestId = (key, prefix, provided = "") => {
  if (provided) return provided;
  const existing = storage()?.getItem(key);
  if (existing) return existing;
  const generated = requestId(prefix);
  storage()?.setItem(key, generated);
  return generated;
};

const clearRequestId = (key) => storage()?.removeItem(key);

export const getManufacturingOptions = async () =>
  (await api.get("/manufacturing/options")).data.data;

export const getBoms = async (params = {}) =>
  (await api.get("/manufacturing/boms", { params })).data.data;

export const getBom = async (id) =>
  (await api.get(`/manufacturing/boms/${id}`)).data.data;

export const createBom = async (payload) =>
  (await api.post("/manufacturing/boms", payload)).data.data;

export const updateBom = async (id, payload) =>
  (await api.put(`/manufacturing/boms/${id}`, payload)).data.data;

export const activateBom = async (id) =>
  (await api.post(`/manufacturing/boms/${id}/activate`)).data.data;

export const archiveBom = async (id) =>
  (await api.post(`/manufacturing/boms/${id}/archive`)).data.data;

export const deleteBom = async (id) =>
  (await api.delete(`/manufacturing/boms/${id}`)).data.data;

export const getManufacturingOrders = async (params = {}) =>
  (await api.get("/manufacturing/orders", { params })).data.data;

export const getManufacturingOrder = async (id) =>
  (await api.get(`/manufacturing/orders/${id}`)).data.data;

export const createManufacturingOrder = async (payload) => {
  const key = `manufacturing-create:${payload.bomId || "new"}`;
  const idempotencyKey = stableRequestId(
    key,
    "MANUFACTURING-CREATE",
    payload.requestId
  );
  const response = await api.post(
    "/manufacturing/orders",
    { ...payload, requestId: idempotencyKey },
    { headers: { "Idempotency-Key": idempotencyKey } }
  );
  clearRequestId(key);
  return response.data.data;
};

export const releaseManufacturingOrder = async (id) =>
  (await api.post(`/manufacturing/orders/${id}/release`)).data.data;

export const replanManufacturingMaterials = async (id, payload = {}) => {
  const key = `manufacturing-replan:${id}`;
  const idempotencyKey = stableRequestId(
    key,
    "MANUFACTURING-REPLAN",
    payload.requestId
  );
  const response = await api.post(
    `/manufacturing/orders/${id}/replan-materials`,
    { ...payload, requestId: idempotencyKey },
    { headers: { "Idempotency-Key": idempotencyKey } }
  );
  clearRequestId(key);
  return response.data.data;
};

export const completeManufacturingOrder = async (id, payload = {}) => {
  const key = `manufacturing-complete:${id}`;
  const idempotencyKey = stableRequestId(
    key,
    "MANUFACTURING-COMPLETE",
    payload.requestId
  );
  const response = await api.post(
    `/manufacturing/orders/${id}/complete`,
    { ...payload, requestId: idempotencyKey },
    { headers: { "Idempotency-Key": idempotencyKey } }
  );
  clearRequestId(key);
  return response.data.data;
};

export const reverseManufacturingCompletion = async (
  orderId,
  completionId,
  payload = {}
) => {
  const key = `manufacturing-reverse:${completionId}`;
  const idempotencyKey = stableRequestId(
    key,
    "MANUFACTURING-REVERSE",
    payload.requestId
  );
  const response = await api.post(
    `/manufacturing/orders/${orderId}/completions/${completionId}/reverse`,
    { ...payload, requestId: idempotencyKey },
    { headers: { "Idempotency-Key": idempotencyKey } }
  );
  clearRequestId(key);
  return response.data.data;
};

export const cancelManufacturingOrder = async (id, cancellationNote) =>
  (
    await api.post(`/manufacturing/orders/${id}/cancel`, {
      cancellationNote,
    })
  ).data.data;

export const deleteManufacturingOrder = async (id) =>
  (await api.delete(`/manufacturing/orders/${id}`)).data.data;

export const exportManufacturingOrder = async (id, format = "xlsx") =>
  api.get(`/manufacturing/orders/${id}/export`, {
    params: { format },
    responseType: "blob",
  });
