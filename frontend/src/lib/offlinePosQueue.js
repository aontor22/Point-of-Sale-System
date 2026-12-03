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

// Legacy unowned data is never read into a register, reassigned or deleted.
const validOwner = (owner) => Boolean(owner && typeof owner.companyId === "string" && owner.companyId.trim() && typeof owner.userId === "string" && owner.userId.trim());
export const getPosOwner = () => {
  const user = readStorage("zensoft_pos_user", null);
  const owner = { companyId: user?.companyId, userId: user?.id };
  return validOwner(owner) ? owner : null;
};
export const samePosOwner = (a, b) => validOwner(a) && validOwner(b) && a.companyId === b.companyId && a.userId === b.userId;
const scopedKey = (key, owner) => validOwner(owner) ? `${key}:v2:${encodeURIComponent(JSON.stringify([owner.companyId, owner.userId]))}` : null;
const currentOwner = owner => samePosOwner(owner, getPosOwner());
const readQueue = owner => {
  const key = scopedKey(POS_QUEUE_KEY, owner);
  const rows = key ? readStorage(key, []) : [];
  return Array.isArray(rows) ? rows : [];
};
export const getQueuedPosOrders = (owner = getPosOwner()) => currentOwner(owner) ? readQueue(owner) : [];
const setQueuedPosOrders = (owner, rows) => {
  const key = scopedKey(POS_QUEUE_KEY, owner);
  if (!key) throw new Error("POS account unavailable");
  writeStorage(key, rows);
  notifyQueueChange();
};
export const getQueuedPosOrderCount = (owner = getPosOwner()) => getQueuedPosOrders(owner).length;
export const hasLegacyPosData = () => {
  const rows = readStorage(POS_QUEUE_KEY, []);
  const draft = readStorage(POS_CART_DRAFT_KEY, {});
  return Boolean((Array.isArray(rows) && rows.length) || (draft && typeof draft === "object" && Object.keys(draft).length));
};
export const queuePosOrder = (payload = {}, reason = "Offline", owner = getPosOwner()) => {
  if (!currentOwner(owner)) throw new Error("POS account changed; order not queued");
  const clientOrderId = payload.clientOrderId || makeClientOrderId();
  const queue = readQueue(owner);
  const existing = queue.find(item => item.clientOrderId === clientOrderId);
  if (existing) return existing;
  const queueItem = {
    id: clientOrderId, clientOrderId,
    payload: { ...payload, clientOrderId, expectedOwner: { ...owner } },
    status: "PENDING", attempts: 0, reason,
    createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), lastError: "",
  };
  setQueuedPosOrders(owner, [...queue, queueItem]);
  return queueItem;
};
const removeQueuedPosOrder = (owner, clientOrderId) => setQueuedPosOrders(owner, readQueue(owner).filter(item => item.clientOrderId !== clientOrderId));
const updateQueuedPosOrder = (owner, clientOrderId, patch) => setQueuedPosOrders(owner, readQueue(owner).map(item => item.clientOrderId === clientOrderId ? { ...item, ...patch, updatedAt: new Date().toISOString() } : item));
const activeSyncs = new Set();
export const syncQueuedPosOrders = async (createOrder, callbacks = {}, owner = getPosOwner()) => {
  const key = scopedKey(POS_QUEUE_KEY, owner);
  const allowed = () => currentOwner(owner) && typeof callbacks.shouldContinue === "function" && callbacks.shouldContinue();
  if (!key || !allowed() || !isBrowserOnline() || activeSyncs.has(key)) return { synced: 0, failed: 0, skipped: true };
  activeSyncs.add(key);
  let synced = 0, failed = 0;
  try {
    for (const item of readQueue(owner)) {
      if (!allowed()) break;
      if (!samePosOwner(item?.payload?.expectedOwner, owner)) { failed += 1; break; }
      try {
        updateQueuedPosOrder(owner, item.clientOrderId, { status: "SYNCING", attempts: Number(item.attempts || 0) + 1, lastError: "" });
        if (!allowed()) { updateQueuedPosOrder(owner, item.clientOrderId, {status: "PENDING"}); break; }
        const sale = await createOrder(item.payload);
        // A confirmed response belongs to the captured owner, even if the UI session changed.
        removeQueuedPosOrder(owner, item.clientOrderId);
        synced += 1;
        if (allowed()) callbacks.onSynced?.(sale, item);
      } catch (error) {
        failed += 1;
        updateQueuedPosOrder(owner, item.clientOrderId, { status: "PENDING", lastError: error?.response?.data?.message || error?.message || "Sync failed" });
        if (allowed()) callbacks.onFailed?.(error, item);
        if (!isNetworkError(error) || !allowed()) break;
      }
    }
    return { synced, failed, skipped: false };
  } finally { activeSyncs.delete(key); notifyQueueChange(); }
};
export const getPosCartDraft = (owner = getPosOwner()) => {
  const key = scopedKey(POS_CART_DRAFT_KEY, owner);
  const draft = key && currentOwner(owner) ? readStorage(key, {}) : {};
  return draft && typeof draft === "object" && !Array.isArray(draft) ? draft : {};
};
export const savePosCartDraft = (cart = {}, owner = getPosOwner()) => {
  if (!currentOwner(owner)) return;
  writeStorage(scopedKey(POS_CART_DRAFT_KEY, owner), cart && typeof cart === "object" && !Array.isArray(cart) ? cart : {});
};
export const clearPosCartDraft = (owner = getPosOwner()) => {
  if (!currentOwner(owner) || typeof window === "undefined") return;
  window.localStorage.removeItem(scopedKey(POS_CART_DRAFT_KEY, owner));
};
