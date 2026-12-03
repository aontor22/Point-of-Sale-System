import test from "node:test";
import assert from "node:assert/strict";
import { makePosLockManager, makePosLocalStorage } from "./pos-lock-fixture.mjs";
import * as tabA from "../../frontend/src/lib/offlinePosQueue.js?tab=a";
import * as tabB from "../../frontend/src/lib/offlinePosQueue.js?tab=b";
const allow = () => true;
const callbacks = { shouldContinue: allow };
async function setup(run) {
  const old = globalThis.window;
  const data = new Map([["zensoft_pos_user", JSON.stringify({ id: "a", companyId: "c" })]]);
  const locks = makePosLockManager();
  globalThis.window = { navigator: { locks }, localStorage: makePosLocalStorage(data), dispatchEvent: () => {} };
  try { await run(data, locks); } finally { if (old === undefined) delete globalThis.window; else globalThis.window = old; }
}
const add = (tab,id,check=allow) => tab.queuePosOrder({clientOrderId:id}, "Offline", undefined, check);
const ids = () => tabA.getQueuedPosOrders().map(x=>x.clientOrderId).sort();
const orderedIds = () => tabA.getQueuedPosOrders().map(x=>x.clientOrderId);
test("simulated tabs serialize queue writes and preserve all pending orders", () => setup(async () => {
  await Promise.all(Array.from({length:40},(_,i)=>add(i%2?tabA:tabB,`order-${i}`)));
  assert.equal(ids().length,40);
  await Promise.all([add(tabA,"same"),add(tabB,"same")]);
  assert.equal(ids().length,41);
}));

test("FIFO sequence is stable when timestamps match and IDs sort in the opposite order", () => setup(async () => {
  await add(tabA,"z-first");
  await add(tabB,"a-second");
  const rows=tabA.getQueuedPosOrders();
  assert.deepEqual(rows.map(row=>row.clientOrderId),["z-first","a-second"]);
  assert.deepEqual(rows.map(row=>row.queueSequence),[1,2]);
}));


test("offline sync submits queued orders in queueSequence order", () => setup(async () => {
  await add(tabA,"z-first");
  await add(tabB,"a-second");
  const submitted=[];
  const result=await tabA.syncQueuedPosOrders(async payload=>{submitted.push(payload.clientOrderId);return {id:payload.clientOrderId};},callbacks);
  assert.equal(result.synced,2);
  assert.deepEqual(submitted,["z-first","a-second"]);
  assert.deepEqual(orderedIds(),[]);
}));

test("only one tab syncs; another tab can enqueue while HTTP is pending", () => setup(async () => {
  await add(tabA,"one"); let release, started;
  const ready = new Promise(r=>{started=r;});
  const running=tabA.syncQueuedPosOrders(()=>new Promise(r=>{release=r;started();}),callbacks);
  await ready;
  assert.equal((await tabB.syncQueuedPosOrders(()=>assert.fail("duplicate submission"),callbacks)).skipped,true);
  await add(tabB,"two"); assert.deepEqual(ids(),["one","two"]);
  release({id:"sale"}); assert.equal((await running).synced,1);assert.deepEqual(ids(),["two"]);
  assert.equal((await tabB.syncQueuedPosOrders(async()=>({id:"sale2"}),callbacks)).synced,1);assert.deepEqual(ids(),[]);
}));
test("permission revoked while waiting for write lock leaves queue untouched", () => setup(async (_data,locks) => {
  const key=`zensoft_pos_offline_queue:v2:${encodeURIComponent(JSON.stringify(["c","a"]))}:write`;
  let release; const held=locks.request(key,{mode:"exclusive"},()=>new Promise(r=>{release=r;}));
  let permitted=true; const pending=add(tabA,"blocked",()=>permitted);permitted=false;release();await held;
  await assert.rejects(pending,/permission changed/); assert.deepEqual(ids(),[]);
}));

test("permission revoked while waiting for the write lock does not migrate or mutate legacy storage", () => setup(async (data,locks) => {
  const key=`zensoft_pos_offline_queue:v2:${encodeURIComponent(JSON.stringify(["c","a"]))}`;
  data.set(key,JSON.stringify([{id:"legacy",clientOrderId:"legacy",payload:{clientOrderId:"legacy",expectedOwner:{companyId:"c",userId:"a"}},status:"PENDING"}]));
  let release;
  const held=locks.request(`${key}:write`,{mode:"exclusive"},()=>new Promise(resolve=>{release=resolve;}));
  let permitted=true;
  const pending=add(tabA,"blocked",()=>permitted);
  permitted=false;
  release();
  await held;
  await assert.rejects(pending,/permission changed/);
  assert.equal(data.has(key),true);
  assert.equal(data.has(`${key}:item:legacy`),false);
  assert.deepEqual(orderedIds(),["legacy"]);
}));

test("sync error retains pending order and releases cross-tab lock", () => setup(async () => {
  await add(tabA,"retry");const failed=await tabA.syncQueuedPosOrders(async()=>{throw Object.assign(new Error("denied"),{response:{status:403}});},callbacks);
  assert.equal(failed.failed,1);assert.equal(tabA.getQueuedPosOrders()[0].status,"PENDING");
  assert.equal((await tabB.syncQueuedPosOrders(async()=>({id:"ok"}),callbacks)).synced,1);assert.deepEqual(ids(),[]);
}));
test("unsupported browsers preserve existing queue and reject unsafe new writes", () => setup(async () => {
  await add(tabA,"old");globalThis.window.navigator={};
  await assert.rejects(add(tabB,"new"),/Web Locks/);
  await assert.rejects(tabB.syncQueuedPosOrders(()=>assert.fail(),callbacks),/Web Locks/);
  assert.deepEqual(ids(),["old"]);
}));

test("missing enqueue permission callback never writes", () => setup(async () => {
  await assert.rejects(tabA.queuePosOrder({clientOrderId:"denied"}),/permission changed/);
  assert.deepEqual(ids(),[]);
}));
