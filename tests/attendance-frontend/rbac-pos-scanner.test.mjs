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
