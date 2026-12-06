const test = require("node:test");
const assert = require("node:assert/strict");
const {requireProductPrint} = require("../../src/modules/product/product-print-access");
const {PERMISSION_CATALOG} = require("../../src/modules/role/permission-catalog");
const actor = (...keys) => ({companyId:"a", role:{companyId:"a",status:true,permissions:keys.map(key=>({permission:{key}}))}});
function status(user,mode){let code=200;requireProductPrint({user,query:{mode}},{status(n){code=n;return this},json(){}},e=>{if(e)throw e});return code;}
test("mode-specific print rights and legacy both-rights requirement",()=>{
 const b="products.print.barcode",q="products.print.qr";
 for(const key of ["products.view","products.create","products.import","pos.view",b,q,"products.*","products.manage","*"]){
  const broad=["products.*","products.manage","*"].includes(key);
  assert.equal(status(actor(key),"barcode"),broad||key===b?200:403);
  assert.equal(status(actor(key),"qr"),broad||key===q?200:403);
  assert.equal(status(actor(key),undefined),broad?200:403);
 }
 assert.equal(status(actor(b,q),undefined),200);assert.equal(status(null,"barcode"),401);assert.equal(status(actor(b,q),["qr"]),400);
});
test("two canonical print permissions without changing other grants",()=>{
 assert.equal(PERMISSION_CATALOG.length,189);assert.equal(new Set(PERMISSION_CATALOG.map(p=>p.key)).size,189);
 const rows=require("../../src/modules/role/permission-catalog.products-print.v1.json");assert.deepEqual(rows.map(p=>p.key),["products.print.barcode","products.print.qr"]);
});
