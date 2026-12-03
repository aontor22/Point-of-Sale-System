// Isolated real-browser test; no application server, credentials or external network.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { chromium } from "@playwright/test";
const source = readFileSync(new URL("../../frontend/src/lib/offlinePosQueue.js", import.meta.url));
const server = createServer((req,res) => {
  if (req.url === "/queue.js") { res.writeHead(200,{"Content-Type":"text/javascript"});res.end(source); }
  else { res.writeHead(200,{"Content-Type":"text/html"});res.end("<!doctype html><title>Isolated POS queue QA</title>"); }
});
await new Promise((resolve,reject)=>{server.once("error",reject);server.listen(0,"127.0.0.1",resolve);});
let browser;
try {
  browser = await chromium.launch({channel:"chromium",headless:true});
  const context = await browser.newContext();
  const a = await context.newPage(), b = await context.newPage();
  const url=`http://127.0.0.1:${server.address().port}/`;
  for (const page of [a,b]) {
    await page.goto(url);
    await page.evaluate(async()=>{
      window.q = await import("/queue.js");
      localStorage.setItem("zensoft_pos_user",JSON.stringify({id:"qa-user",companyId:"qa-company"}));
      if (!navigator.locks) throw new Error("Browser Web Locks unavailable");
      window.addOrder = id => window.q.queuePosOrder({clientOrderId:id},"Offline",undefined,()=>true);
      window.callbacks={shouldContinue:()=>true};
    });
  }
  await Promise.all([a,b].map((page,index)=>page.evaluate(index=>{
    window.pending=Promise.all(Array.from({length:20},(_,i)=>window.addOrder(`${index}-${i}`)));
  },index)));
  await Promise.all([a,b].map(page=>page.evaluate(()=>window.pending)));
  assert.equal(await a.evaluate(()=>window.q.getQueuedPosOrders().length),40);
  console.log("PASS: real Chromium two-tab concurrent enqueue preserves 40 orders");
  await a.evaluate(()=>{
    window.calls=0;
    window.running=window.q.syncQueuedPosOrders(async payload=>{
      window.calls++;
      if(window.calls===1) await new Promise(resolve=>{window.release=resolve;});
      return {id:payload.clientOrderId};
    },window.callbacks);
  });
  await a.waitForFunction(()=>typeof window.release === "function");
  assert.equal((await b.evaluate(()=>window.q.syncQueuedPosOrders(()=>{throw new Error("duplicate sync");},window.callbacks))).skipped,true);
  await b.evaluate(()=>window.addOrder("during-sync"));
  await a.evaluate(()=>window.release());
  assert.equal((await a.evaluate(()=>window.running)).synced,40);
  assert.deepEqual(await b.evaluate(()=>window.q.getQueuedPosOrders().map(x=>x.clientOrderId)),["during-sync"]);
  console.log("PASS: real cross-tab sync exclusivity and new enqueue during in-flight submission");
  await a.evaluate(()=>{window.running=window.q.syncQueuedPosOrders(()=>new Promise(()=>{}),window.callbacks);});
  await a.waitForFunction(()=>window.q.getQueuedPosOrders()[0]?.status === "SYNCING");
  await a.close();
  // Browser may release the closed document's lock asynchronously.
  await b.waitForFunction(async()=>!(await navigator.locks.query()).held.some(lock=>lock.name.endsWith(":sync")));
  assert.equal((await b.evaluate(()=>window.q.syncQueuedPosOrders(async()=>({id:"recovered"}),window.callbacks))).synced,1);
  assert.equal(await b.evaluate(()=>window.q.getQueuedPosOrders().length),0);
  console.log("PASS: tab closure releases lock and pending order can be retried");
} finally {
  try { await browser?.close(); } finally { await new Promise(resolve=>server.close(resolve)); }
}
