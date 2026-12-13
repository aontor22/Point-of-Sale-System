"use strict";
// Mandatory CI contract: reviewed metadata and source fingerprints; no database access.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,"../../..");
const baseline=require('../fixtures/rbac-reviewed-baseline.json');
const catalog=require(path.join(root,'backend/src/modules/role/permission-catalog')).PERMISSION_CATALOG.map(x=>x.key).sort();
const {collectRouteAccess}=require(path.join(root,'backend/scripts/sync-api-docs'));
const actual=collectRouteAccess();
const crypto=require("node:crypto");
for(const [file,digest] of Object.entries(baseline.policyHashes)) assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(root,file))).digest("hex"),digest,`Reviewed policy changed: ${file}; review and update its fingerprint deliberately`);
const presets=JSON.parse(fs.readFileSync(path.join(root,"frontend/src/pages/userManagement/rolePresets.js"),"utf8").match(/Object\.freeze\((\[[\s\S]*\])\);/)[1]);
assert.deepEqual(presets,baseline.presets);
const generated=require(path.join(root,'backend/src/docs/route-access.generated.json'));
assert.deepEqual(catalog,baseline.catalog,'Catalog changed: review and update baseline deliberately');
assert.deepEqual(actual,generated,'Route metadata out of sync');
assert.deepEqual(actual,baseline.routes,'Route authorization contract changed: review exact operation');
const noStatic=Object.fromEntries(Object.entries(actual).filter(([k,v])=>!v.allOf.length&&!v.anyOf.length));
assert.deepEqual(noStatic,Object.fromEntries(Object.entries(baseline.nonStatic).map(([k,v])=>[k,v.access])),'Nonstatic route allowlist drift');
for(const [k,v] of Object.entries(baseline.nonStatic)){assert.ok(v.reason&&v.routeSource&&v.policySource,k);assert.ok(fs.existsSync(path.join(root,v.routeSource)),k);assert.ok(fs.existsSync(path.join(root,v.policySource)),k);}
console.log(`PASS: ${catalog.length} catalog keys, ${Object.keys(actual).length} operations, ${Object.keys(noStatic).length} reviewed nonstatic exceptions`);
console.log('SCOPE: metadata and reviewed source fingerprint drift only. Does not establish exhaustive frontend or controller runtime enforcement.');
