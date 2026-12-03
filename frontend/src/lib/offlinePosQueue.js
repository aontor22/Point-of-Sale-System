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

const itemPrefix = owner => {
  const key = scopedKey(POS_QUEUE_KEY, owner);
  return key ? `${key}:item:` : null;
};

const readLegacyArray = owner => {
  const key = scopedKey(POS_QUEUE_KEY, owner);
  const rows = key ? readStorage(key, []) : [];
  return Array.isArray(rows) ? rows.filter(row => row && row.clientOrderId) : [];
};

const itemStorageKey = (owner, clientOrderId) => {
  const prefix = itemPrefix(owner);
  return prefix && clientOrderId ? `${prefix}${encodeURIComponent(String(clientOrderId))}` : null;
};

const readItem = (owner, clientOrderId) => {
  const key = itemStorageKey(owner, clientOrderId);
  if (!key || typeof window === "undefined") return null;
  const row = safeJsonParse(window.localStorage.getItem(key), null);
  return row && row.clientOrderId === clientOrderId ? row : null;
};

const putItem = (owner, item) => {
  const key = itemStorageKey(owner, item?.clientOrderId);
  if (!key) throw new Error("POS order identifier unavailable");
  writeStorage(key, item);
};

const deleteItem = (owner, clientOrderId) => {
  const key = itemStorageKey(owner, clientOrderId);
  if (key && typeof window !== "undefined") window.localStorage.removeItem(key);
};

const hasValidQueueSequence = row => Number.isSafeInteger(Number(row?.queueSequence)) && Number(row.queueSequence) > 0;
const compareQueueRows = (a, b) => {
  const aHasSequence = hasValidQueueSequence(a);
  const bHasSequence = hasValidQueueSequence(b);
  if (aHasSequence && bHasSequence) {
    const sequenceDifference = Number(a.queueSequence) - Number(b.queueSequence);
    if (sequenceDifference) return sequenceDifference;
  } else if (aHasSequence !== bHasSequence) {
    return aHasSequence ? -1 : 1;
  }

  return String(a.createdAt || "").localeCompare(String(b.createdAt || "")) ||
    String(a.clientOrderId).localeCompare(String(b.clientOrderId));
};

// Each order has its own key. The legacy array is included until migration completes.
// Temporary sequence values preserve its original FIFO order even during a partial migration.
const readQueue = owner => {
  const prefix = itemPrefix(owner);
  if (!prefix || typeof window === "undefined") return [];

  const byId = new Map();
  for (const [index, row] of readLegacyArray(owner).entries()) {
    byId.set(row.clientOrderId, {
      ...row,
      queueSequence: hasValidQueueSequence(row) ? Number(row.queueSequence) : index + 1,
    });
  }

  const storage = window.localStorage;
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key || !key.startsWith(prefix)) continue;
    const row = safeJsonParse(storage.getItem(key), null);
    if (row && row.clientOrderId) byId.set(row.clientOrderId, row);
  }

  return [...byId.values()].sort(compareQueueRows);
};

export const getQueuedPosOrders = (owner = getPosOwner()) => currentOwner(owner) ? readQueue(owner) : [];
export const getQueuedPosOrderCount = (owner = getPosOwner()) => getQueuedPosOrders(owner).length;

export const hasLegacyPosData = () => {
  const rows = readStorage(POS_QUEUE_KEY, []);
  const draft = readStorage(POS_CART_DRAFT_KEY, {});
  return Boolean((Array.isArray(rows) && rows.length) || (draft && typeof draft === "object" && Object.keys(draft).length));
};

// Separate short storage locks from the network sync lock. A new offline order
// must not wait for an in-flight HTTP request in another tab.
const lockManager = () => typeof window !== "undefined" ? window.navigator?.locks : null;
const requireLocks = () => {
  const locks = lockManager();
  if (!locks || typeof locks.request !== "function") {
    throw new Error("Safe offline POS requires browser Web Locks (HTTPS or localhost). Use a supported browser; pending orders and cart are retained.");
  }
  return locks;
};
const withQueueLock = (owner, work) => {
  const key = scopedKey(POS_QUEUE_KEY, owner);
  if (!key) throw new Error("POS account unavailable");
  return requireLocks().request(`${key}:write`, { mode: "exclusive" }, work);
};

// Migrate the old owner-scoped array while holding the same lock as all new writes.
// Do not remove the legacy key until every row has been persisted successfully.
const migrateLegacyQueue = owner => {
  const legacyKey = scopedKey(POS_QUEUE_KEY, owner);
  if (!legacyKey || typeof window === "undefined") return;
  const raw = window.localStorage.getItem(legacyKey);
  if (raw === null) return;

  const rows = readLegacyArray(owner);
  for (const [index, row] of rows.entries()) {
    const existing = readItem(owner, row.clientOrderId);
    if (!existing) {
      putItem(owner, {
        ...row,
        queueSequence: hasValidQueueSequence(row) ? Number(row.queueSequence) : index + 1,
      });
    } else if (!hasValidQueueSequence(existing)) {
      putItem(owner, { ...existing, queueSequence: index + 1 });
    }
  }

  window.localStorage.removeItem(legacyKey);
};

const MUTATION_SKIPPED = Symbol("POS queue mutation skipped");
const mutateQueue = async (owner, work, guard = () => true) => {
  const result = await withQueueLock(owner, () => {
    // Recheck account and permission after acquiring the lock, before migration
    // or any storage write. This prevents a stale tab from mutating the queue.
    if (!guard()) return MUTATION_SKIPPED;
    migrateLegacyQueue(owner);
    if (!guard()) return MUTATION_SKIPPED;
    return work();
  });
  if (result === MUTATION_SKIPPED) return result;
  notifyQueueChange();
  return result;
};

export const queuePosOrder = async (payload = {}, reason = "Offline", owner = getPosOwner(), shouldContinue) => {
  const allowed = () => currentOwner(owner) && typeof shouldContinue === "function" && shouldContinue();
  if (!allowed()) throw new Error("POS account or permission changed; order not queued");

  const result = await mutateQueue(owner, () => {
    if (!allowed()) throw new Error("POS account or permission changed; order not queued");

    const clientOrderId = payload.clientOrderId || makeClientOrderId();
    const existing = readItem(owner, clientOrderId);
    if (existing) return existing;

    const queue = readQueue(owner);
    const queueSequence = queue.reduce((max, row) =>
      Math.max(max, hasValidQueueSequence(row) ? Number(row.queueSequence) : 0), 0) + 1;
    const now = new Date().toISOString();
    const queueItem = {
      id: clientOrderId,
      clientOrderId,
      queueSequence,
      payload: { ...payload, clientOrderId, expectedOwner: { ...owner } },
      status: "PENDING",
      attempts: 0,
      reason,
      createdAt: now,
      updatedAt: now,
      lastError: "",
    };

    putItem(owner, queueItem);
    return queueItem;
  }, allowed);

  if (result === MUTATION_SKIPPED) throw new Error("POS account or permission changed; order not queued");
  return result;
};

const removeQueuedPosOrder = (owner, clientOrderId) =>
  mutateQueue(owner, () => deleteItem(owner, clientOrderId));

const updateQueuedPosOrder = (owner, clientOrderId, patch) =>
  mutateQueue(owner, () => {
    const row = readItem(owner, clientOrderId);
    if (row) putItem(owner, { ...row, ...patch, updatedAt: new Date().toISOString() });
  });

const activeSyncs = new Set();
export const syncQueuedPosOrders = async (createOrder, callbacks = {}, owner = getPosOwner()) => {
  const key = scopedKey(POS_QUEUE_KEY, owner);
  const allowed = () => currentOwner(owner) && typeof callbacks.shouldContinue === "function" && callbacks.shouldContinue();
  if (!key || !allowed() || !isBrowserOnline() || activeSyncs.has(key)) return { synced: 0, failed: 0, skipped: true };
  // Avoid an error notification on browsers without locks when there is nothing to sync.
  if (readQueue(owner).length === 0) return { synced: 0, failed: 0, skipped: true };

  const locks = requireLocks();
  activeSyncs.add(key);
  try {
    return await locks.request(`${key}:sync`, { mode: "exclusive", ifAvailable: true }, async lock => {
      if (!lock || !allowed() || !isBrowserOnline()) return { synced: 0, failed: 0, skipped: true };

      let synced = 0;
      let failed = 0;
      for (const item of readQueue(owner)) {
        if (!allowed() || !isBrowserOnline()) break;
        if (!samePosOwner(item?.payload?.expectedOwner, owner)) {
          failed += 1;
          break;
        }

        try {
          const started = await mutateQueue(owner, () => {
            if (!allowed() || !isBrowserOnline()) return false;
            const row = readItem(owner, item.clientOrderId);
            if (!row) return false;
            putItem(owner, {
              ...row,
              status: "SYNCING",
              attempts: Number(row.attempts || 0) + 1,
              lastError: "",
              updatedAt: new Date().toISOString(),
            });
            return true;
          }, () => allowed() && isBrowserOnline());
          if (started === MUTATION_SKIPPED || !started) break;

          if (!allowed() || !isBrowserOnline()) {
            await updateQueuedPosOrder(owner, item.clientOrderId, { status: "PENDING" });
            break;
          }

          const sale = await createOrder(item.payload);
          await removeQueuedPosOrder(owner, item.clientOrderId);
          synced += 1;
          if (allowed()) callbacks.onSynced?.(sale, item);
        } catch (error) {
          failed += 1;
          await updateQueuedPosOrder(owner, item.clientOrderId, {
            status: "PENDING",
            lastError: error?.response?.data?.message || error?.message || "Sync failed",
          });
          if (allowed()) callbacks.onFailed?.(error, item);
          if (!isNetworkError(error) || !allowed()) break;
        }
      }

      return { synced, failed, skipped: false };
    });
  } finally {
    activeSyncs.delete(key);
    notifyQueueChange();
  }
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
