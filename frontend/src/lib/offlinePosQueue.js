const POS_QUEUE_KEY = "zensoft_pos_offline_queue";
const POS_CART_DRAFT_KEY = "zensoft_pos_cart_draft";

const safeJsonParse = (value, fallback) => {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch (_error) {
    return fallback;
  }
};

const readStorage = (key, fallback) => {
  if (typeof window === "undefined") return fallback;
  return safeJsonParse(window.localStorage.getItem(key), fallback);
};

const writeStorage = (key, value) => {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
};

const notifyQueueChange = () => {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("zensoft:pos-offline-queue-change"));
};

export const isBrowserOnline = () => {
  if (typeof navigator === "undefined") return true;
  return navigator.onLine !== false;
};

export const makeClientOrderId = () => {
  const randomPart =
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;

  return `pos-client-${randomPart}`;
};

export const isNetworkError = (error) => {
  if (!error || error.response) return false;
  if (!isBrowserOnline()) return true;
  if (error.code === "ERR_NETWORK" || error.code === "ECONNABORTED") return true;
  if (error.message && /network|offline|timeout|failed to fetch/i.test(error.message)) return true;
  return !error.response;
};

export const getQueuedPosOrders = () => {
  const rows = readStorage(POS_QUEUE_KEY, []);
  return Array.isArray(rows) ? rows : [];
};

export const setQueuedPosOrders = (rows = []) => {
  writeStorage(POS_QUEUE_KEY, Array.isArray(rows) ? rows : []);
  notifyQueueChange();
};

export const getQueuedPosOrderCount = () => getQueuedPosOrders().length;

export const queuePosOrder = (payload = {}, reason = "Offline") => {
  const clientOrderId = payload.clientOrderId || makeClientOrderId();
  const queue = getQueuedPosOrders();
  const existing = queue.find((item) => item.clientOrderId === clientOrderId);

  if (existing) return existing;

  const queueItem = {
    id: clientOrderId,
    clientOrderId,
    payload: { ...payload, clientOrderId },
    status: "PENDING",
    attempts: 0,
    reason,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    lastError: "",
  };

  setQueuedPosOrders([...queue, queueItem]);
  return queueItem;
};

export const removeQueuedPosOrder = (clientOrderId) => {
  const queue = getQueuedPosOrders().filter((item) => item.clientOrderId !== clientOrderId);
  setQueuedPosOrders(queue);
};

export const updateQueuedPosOrder = (clientOrderId, patch = {}) => {
  const queue = getQueuedPosOrders().map((item) =>
    item.clientOrderId === clientOrderId
      ? { ...item, ...patch, updatedAt: new Date().toISOString() }
      : item
  );
  setQueuedPosOrders(queue);
};

export const syncQueuedPosOrders = async (createOrder, callbacks = {}) => {
  if (!isBrowserOnline()) return { synced: 0, failed: getQueuedPosOrderCount(), skipped: true };

  const queue = getQueuedPosOrders();
  let synced = 0;
  let failed = 0;

  for (const item of queue) {
    if (callbacks.shouldContinue && !callbacks.shouldContinue()) break;
    try {
      updateQueuedPosOrder(item.clientOrderId, {
        status: "SYNCING",
        attempts: Number(item.attempts || 0) + 1,
        lastError: "",
      });

      const sale = await createOrder(item.payload);
      removeQueuedPosOrder(item.clientOrderId);
      synced += 1;
      callbacks.onSynced?.(sale, item);
    } catch (error) {
      failed += 1;
      updateQueuedPosOrder(item.clientOrderId, {
        status: "PENDING",
        lastError: error?.response?.data?.message || error?.message || "Sync failed",
      });
      callbacks.onFailed?.(error, item);

      if (!isNetworkError(error)) break;
    }
  }

  notifyQueueChange();
  return { synced, failed, skipped: false };
};

export const getPosCartDraft = () => {
  const draft = readStorage(POS_CART_DRAFT_KEY, {});
  return draft && typeof draft === "object" && !Array.isArray(draft) ? draft : {};
};

export const savePosCartDraft = (cart = {}) => {
  const normalizedCart = cart && typeof cart === "object" && !Array.isArray(cart) ? cart : {};
  writeStorage(POS_CART_DRAFT_KEY, normalizedCart);
};

export const clearPosCartDraft = () => {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(POS_CART_DRAFT_KEY);
};
