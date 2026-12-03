import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import { makePosLockManager, makePosLocalStorage } from "./pos-lock-fixture.mjs";
import {getPosOwner, queuePosOrder, getQueuedPosOrders, getPosCartDraft, savePosCartDraft, clearPosCartDraft, syncQueuedPosOrders, hasLegacyPosData} from "../../frontend/src/lib/offlinePosQueue.js";
const legacyQueue="zensoft_pos_offline_queue",legacyCart="zensoft_pos_cart_draft";
async function setup(run){const previous=globalThis.window;const storage=new Map([[legacyQueue,'[{"clientOrderId":"old"}]'],[legacyCart,'{"old":{"qty":2}}']]);globalThis.window={navigator:{locks:makePosLockManager()},localStorage:makePosLocalStorage(storage),dispatchEvent:()=>{}};const login=(id,companyId)=>storage.set("zensoft_pos_user",JSON.stringify({id,companyId}));try{await run(storage,login);}finally{if(previous===undefined)delete globalThis.window;else globalThis.window=previous;}}
test("queues and drafts are isolated by company and user, and legacy data is retained",()=>setup(async(storage,login)=>{
 const old=storage.get(legacyQueue),draft=storage.get(legacyCart);login("a","c");const a=getPosOwner();assert.equal(hasLegacyPosData(),true);assert.deepEqual(getQueuedPosOrders(),[]);assert.deepEqual(getPosCartDraft(),{});await queuePosOrder({clientOrderId:"same"},"Offline",undefined,()=>true);savePosCartDraft({a:1});
 login("b","c");assert.deepEqual(getQueuedPosOrders(a),[]);assert.deepEqual(getPosCartDraft(a),{});await queuePosOrder({clientOrderId:"same"},"Offline",undefined,()=>true);savePosCartDraft({b:1});await assert.rejects(queuePosOrder({},"offline",a,()=>true));clearPosCartDraft(a);assert.deepEqual(getPosCartDraft(),{b:1});
 login("a","d");assert.deepEqual(getQueuedPosOrders(),[]);assert.deepEqual(getPosCartDraft(),{});login("a","c");assert.deepEqual(getPosCartDraft(),{a:1});assert.deepEqual(getQueuedPosOrders()[0].payload.expectedOwner,a);assert.equal(storage.get(legacyQueue),old);assert.equal(storage.get(legacyCart),draft);
}));
test("account switch during sync never sends the next order or removes another account's queue",()=>setup(async(_storage,login)=>{
 login("a","c");await queuePosOrder({clientOrderId:"one"},"Offline",undefined,()=>true);await queuePosOrder({clientOrderId:"two"},"Offline",undefined,()=>true);let calls=0,notices=0;const result=await syncQueuedPosOrders(async payload=>{calls++;assert.equal(payload.expectedOwner.userId,"a");login("b","c");await queuePosOrder({clientOrderId:"one"},"Offline",undefined,()=>true);return {id:"saved"};},{shouldContinue:()=>true,onSynced:()=>notices++});assert.equal(result.synced,1);assert.equal(calls,1);assert.equal(notices,0);assert.equal(getQueuedPosOrders()[0].clientOrderId,"one");login("a","c");assert.deepEqual(getQueuedPosOrders().map(x=>x.clientOrderId),["two"]);
}));
test("missing identity and missing permission callback fail closed; overlapping same-tab sync is skipped",()=>setup(async(_storage,login)=>{
 assert.equal(getPosOwner(),null);await assert.rejects(queuePosOrder({}));login("a","c");await queuePosOrder({clientOrderId:"one"},"Offline",undefined,()=>true);assert.equal((await syncQueuedPosOrders(()=>assert.fail())).skipped,true);let release,started;const ready=new Promise(r=>{started=r});const running=syncQueuedPosOrders(()=>new Promise(r=>{release=r;started();}),{shouldContinue:()=>true});await ready;assert.equal((await syncQueuedPosOrders(()=>assert.fail(),{shouldContinue:()=>true})).skipped,true);release({id:"sale"});await running;assert.deepEqual(getQueuedPosOrders(),[]);
}));


test("session mismatch is checked before any POS processing, and upgraded checkout binds original owner",()=>{
 const read=p=>readFileSync(new URL("../../"+p,import.meta.url),"utf8");const controller=read("backend/src/modules/pos/pos.controller.js").split("const createPosOrder = async")[1];assert.ok(controller.indexOf("expectedOwner.companyId !== req.user.companyId")<controller.indexOf("getPosRuntimePolicy"));assert.ok(controller.includes("existingSale.createdById !== req.user.id"));const hook=read("frontend/src/pages/sales/logic/usePosRegister.js");assert.ok(hook.includes("expectedOwner: owner"));assert.ok(hook.includes("samePosOwner(owner, getPosOwner())"));assert.ok(hook.includes("queuePosOrder(payload, reason, owner, canWriteForOwner)"));
});
