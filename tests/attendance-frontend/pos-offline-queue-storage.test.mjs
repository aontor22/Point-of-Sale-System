import test from "node:test";
import assert from "node:assert/strict";
import { makePosLockManager, makePosLocalStorage } from "./pos-lock-fixture.mjs";
import { queuePosOrder, getQueuedPosOrders } from "../../frontend/src/lib/offlinePosQueue.js?storage-tests";

const ownerKey = () => `zensoft_pos_offline_queue:v2:${encodeURIComponent(JSON.stringify(["company-a", "user-a"]))}`;
const legacyRows = () => [
  { id: "legacy-z", clientOrderId: "legacy-z", payload: { clientOrderId: "legacy-z", expectedOwner: { companyId: "company-a", userId: "user-a" } }, status: "PENDING", createdAt: "2026-12-03T10:00:00.000Z" },
  { id: "legacy-a", clientOrderId: "legacy-a", payload: { clientOrderId: "legacy-a", expectedOwner: { companyId: "company-a", userId: "user-a" } }, status: "PENDING", createdAt: "2026-12-03T10:00:00.000Z" },
  { id: "legacy-m", clientOrderId: "legacy-m", payload: { clientOrderId: "legacy-m", expectedOwner: { companyId: "company-a", userId: "user-a" } }, status: "PENDING", createdAt: "2026-12-03T10:00:00.000Z" },
];

async function withQueueStorage(run, { failOnItemId = null } = {}) {
  const previous = globalThis.window;
  const data = new Map([
    ["zensoft_pos_user", JSON.stringify({ id: "user-a", companyId: "company-a" })],
    [ownerKey(), JSON.stringify(legacyRows())],
  ]);
  const base = makePosLocalStorage(data);
  let shouldFail = Boolean(failOnItemId);
  const localStorage = {
    getItem: key => base.getItem(key),
    setItem(key, value) {
      if (shouldFail && String(key).endsWith(`:item:${encodeURIComponent(failOnItemId)}`)) {
        shouldFail = false;
        throw new Error("Simulated localStorage write failure");
      }
      base.setItem(key, value);
    },
    removeItem: key => base.removeItem(key),
    key: index => base.key(index),
    get length() { return base.length; },
  };
  globalThis.window = { navigator: { locks: makePosLockManager() }, localStorage, dispatchEvent: () => {} };
  try {
    await run(data, () => { shouldFail = false; });
  } finally {
    if (previous === undefined) delete globalThis.window;
    else globalThis.window = previous;
  }
}

test("legacy queue migration preserves FIFO and writes one key per order", () => withQueueStorage(async data => {
  const legacyKey = ownerKey();
  assert.deepEqual(getQueuedPosOrders().map(row => row.clientOrderId), ["legacy-z", "legacy-a", "legacy-m"]);
  await queuePosOrder({ clientOrderId: "new-order" }, "Offline", undefined, () => true);
  assert.equal(data.has(legacyKey), false);
  const itemKeys = [...data.keys()].filter(key => key.startsWith(`${legacyKey}:item:`));
  assert.equal(itemKeys.length, 4);
  const rows = getQueuedPosOrders();
  assert.deepEqual(rows.map(row => row.clientOrderId), ["legacy-z", "legacy-a", "legacy-m", "new-order"]);
  assert.deepEqual(rows.map(row => row.queueSequence), [1, 2, 3, 4]);
}));

test("failed partial migration retains legacy data and safely resumes on the next write", () => withQueueStorage(async (data, clearFailure) => {
  const legacyKey = ownerKey();
  await assert.rejects(
    queuePosOrder({ clientOrderId: "new-order" }, "Offline", undefined, () => true),
    /Simulated localStorage write failure/,
  );
  assert.equal(data.has(legacyKey), true, "legacy array must remain until every item is written");
  assert.deepEqual(getQueuedPosOrders().map(row => row.clientOrderId), ["legacy-z", "legacy-a", "legacy-m"]);

  clearFailure();
  await queuePosOrder({ clientOrderId: "new-order" }, "Offline", undefined, () => true);
  assert.equal(data.has(legacyKey), false);
  const rows = getQueuedPosOrders();
  assert.deepEqual(rows.map(row => row.clientOrderId), ["legacy-z", "legacy-a", "legacy-m", "new-order"]);
  assert.deepEqual(rows.map(row => row.queueSequence), [1, 2, 3, 4]);
} , { failOnItemId: "legacy-a" }));

test("re-enqueueing the same client order ID is idempotent", () => withQueueStorage(async () => {
  const first = await queuePosOrder({ clientOrderId: "same-order" }, "Offline", undefined, () => true);
  const second = await queuePosOrder({ clientOrderId: "same-order" }, "Offline", undefined, () => true);
  assert.equal(second.queueSequence, first.queueSequence);
  assert.equal(getQueuedPosOrders().filter(row => row.clientOrderId === "same-order").length, 1);
}));
