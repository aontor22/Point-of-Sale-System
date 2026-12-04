import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read=p=>readFileSync(new URL(`../../${p}`,import.meta.url),"utf8");
test("scanner pairing binds original owner and stops polling on account or authorization changes",()=>{
  const modal=read("frontend/src/components/ui/pos/PosScannerModal.jsx");
  assert.match(modal,/const owner = getPosOwner\(\)/);
  assert.match(modal,/createPosScanSession\(owner\)/);
  assert.match(modal,/await getPosScanSession\(session.id\);[\s\S]*?if \(!ownerIsCurrent\(\)\)/);
  assert.match(modal,/\[401, 402, 403, 404, 409\]\.includes/);
  assert.match(modal,/if \(!cancelled && !terminal\) pollTimer = window.setTimeout/);
  assert.doesNotMatch(modal,/setInterval\(pollRemoteSession/);
  assert.match(read("frontend/src/services/posService.js"),/api.post\("\/pos\/scan-sessions", \{ expectedOwner \}\)/);
  assert.match(read("frontend/src/pages/sales/logic/usePosRegister.js"),/const handleScanResult = async \(scanCode\) => \{\s*if \(!ownerIsCurrent\(\)\) return;/);
});

test("remote phone scanner permission matches backend, with local camera and manual input retained",async()=>{
  const {hasPermission}=await import("../../frontend/src/utils/permissions.js");
  const {hasPermission:backend}=await import("../../backend/src/middleware/permission.middleware.js").then(m=>m.default);
  const actor=keys=>({id:"u",companyId:"c",roleType:"CASHIER",permissions:keys,role:{status:true,companyId:"c",permissions:keys.map(key=>({permission:{key}}))}});
  for(const keys of [[],["pos.view"],["pos.create"],["pos.scanner.manage"],["pos.view","pos.scanner.manage"],["pos.manage"],["pos.*"],["*"],["sales.view"]]){
    const a=actor(keys);for(const key of ["pos.view","pos.scanner.manage","pos.create"])assert.equal(hasPermission(key,a),backend(a,key),`${keys}: ${key}`);
  }
  const modal=read("frontend/src/components/ui/pos/PosScannerModal.jsx");
  assert.match(modal,/can\("pos.view"\) && can\("pos.scanner.manage"\)/);
  assert.match(modal,/disabled=\{!phoneScannerAllowed\}/);
  assert.match(modal,/!open \|\| mode !== "phone" \|\| !phoneScannerAllowed/);
  assert.match(modal,/samePosOwner\(owner, getPosOwner\(\)\) && canPairPhoneScanner\(\)/);
  assert.match(modal,/onClick=\{\(\) => setMode\("device"\)\}/);
  assert.match(modal,/onSubmit=\{submitManualCode\}/);
});
