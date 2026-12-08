const test = require('node:test');
const assert = require('node:assert/strict');
const {hasPermission} = require('../../src/middleware/permission.middleware');
const {REPORT_KEYS, REPORT_OPTIONS, requireReportTenant, requireReportExport, requireReportOptions} = require('../../src/modules/report/report-access');
const {PERMISSION_CATALOG} = require('../../src/modules/role/permission-catalog');
const fs = require('node:fs');
const path = require('node:path');
const actor = (...keys) => ({companyId:'tenant-a', role:{companyId:'tenant-a',status:true,permissions:keys.map(key=>({permission:{key}}))}});
function invoke(guard,req) { const result={status:200}; guard(req,{status(n){result.status=n;return this;},json(body){result.body=body;return this;}},()=>{result.passed=true;}); return result; }
const keys=REPORT_KEYS.flatMap(k=>['view','export'].map(a=>`reports.${k}.${a}`));
test('all 24 report grants are unique; legacy exact keys are not runtime aliases',()=>{
 assert.equal(REPORT_KEYS.length,12); assert.equal(PERMISSION_CATALOG.length,266);
 assert.equal(new Set(PERMISSION_CATALOG.map(r=>r.key)).size,266);
 for(const key of keys) assert.equal(PERMISSION_CATALOG.filter(r=>r.key===key).length,1);
 for(const grant of [...keys,'reports.view','reports.export','reports.*','reports.manage','*','finance.profit-loss.view']) for(const key of keys) assert.equal(hasPermission(actor(grant),key),grant===key||['reports.*','reports.manage','*'].includes(grant));
});
test('export requires matching view and export, denies cross-report and invalid keys',()=>{
 for(const key of REPORT_KEYS){const view=`reports.${key}.view`,exp=`reports.${key}.export`;for(const grants of [[view],[exp],['reports.view','reports.export'],[view,`reports.${REPORT_KEYS.find(k=>k!==key)}.export`],[],[view,exp],['reports.*'],['reports.manage'],['*']]){const allow=grants.length===2&&grants.includes(view)&&grants.includes(exp)||grants.some(g=>['reports.*','reports.manage','*'].includes(g));assert.equal(Boolean(invoke(requireReportExport,{user:actor(...grants),params:{reportKey:key}}).passed),allow);}}
 for(const key of ['constructor','__proto__','toString','unknown',null, ['sales']])assert.equal(invoke(requireReportExport,{user:actor('*'),params:{reportKey:key}}).status,404);
 assert.equal(invoke(requireReportExport,{params:{reportKey:'sales'}}).status,401);
});
test('lookup access is per report, omitted key yields only authorized union, malformed and forbidden requests fail closed',()=>{
 for(const key of REPORT_KEYS){const req={user:actor(`reports.${key}.view`),query:{reportKey:key}};assert.equal(invoke(requireReportOptions,req).passed,true);assert.deepEqual([...req.reportOptionKeys],REPORT_OPTIONS[key]);for(const other of REPORT_KEYS.filter(k=>k!==key))assert.equal(invoke(requireReportOptions,{user:req.user,query:{reportKey:other}}).status,403);}
 const req={user:actor('reports.sales.view','reports.taxes.view'),query:{}};assert.equal(invoke(requireReportOptions,req).passed,true);assert.deepEqual([...req.reportOptionKeys],['stores','products','customers']);
 for(const key of ['','constructor',[],{},null])assert.equal(invoke(requireReportOptions,{user:actor('*'),query:{reportKey:key}}).status,400);
 assert.equal(invoke(requireReportOptions,{user:actor('reports.sales.export'),query:{}}).status,403);
});
test('options controller runs only authorized company-scoped lookups',async()=>{
 const Module=require('node:module'),file=require.resolve('../../src/modules/report/report.controller'),original=Module._load,calls=[];
 const prisma=Object.fromEntries(['store','product','category','brand','unit','customer','supplier'].map(model=>[model,{findMany:async query=>{calls.push(model);assert.deepEqual(query.where,{companyId:'tenant-a',status:true});return [{id:model}];}}]));
 let controller;try{Module._load=function(request,parent,...args){if(parent?.filename===file){if(request==='../../config/prisma')return prisma;if(request==='./report.export')return {}; }return original.call(this,request,parent,...args);};controller=require(file);}finally{Module._load=original;delete require.cache[file];}
 const req={user:actor('reports.sales.view'),query:{reportKey:'sales',companyId:'foreign'}};assert.equal(invoke(requireReportOptions,req).passed,true);let body;await controller.getReportOptions(req,{status(n){assert.equal(n,200);return this;},json(b){body=b;}},err=>{throw err;});assert.deepEqual(calls,['store','product']);assert.deepEqual(body.data.customers,[]);assert.deepEqual(body.data.products,[{id:'product'}]);
});
test('report API documentation matches permission contract',()=>{
 const map=require('../../src/docs/route-access.generated.json');for(const key of REPORT_KEYS){assert.deepEqual(map[`GET /reports/${key}`].allOf,[`reports.${key}.view`]);assert.ok(map['GET /reports/{reportKey}/export'].conditional.some(c=>c.when===`reportKey=${key}`&&c.allOf.join(',')===`reports.${key}.view,reports.${key}.export`));}
 assert.deepEqual(map['GET /reports/options'].anyOf,[REPORT_KEYS.map(k=>`reports.${k}.view`)]);
 const sql=fs.readFileSync(path.resolve(__dirname,'../../prisma/migrations/20261208100000_granular_report_permissions/migration.sql'),'utf8');assert.doesNotMatch(sql,/DROP TABLE|DELETE FROM|ALTER TABLE/);assert.match(sql,/ON CONFLICT \("roleId", "permissionId"\) DO NOTHING/);
});

test('tenant reports reject users without a company; every report route checks tenant scope',()=>{
 assert.equal(invoke(requireReportTenant,{user:{roleType:'SUPER_ADMIN',companyId:null}}).status,403);
 assert.equal(invoke(requireReportTenant,{user:actor('reports.sales.view')}).passed,true);
 const source=fs.readFileSync(path.resolve(__dirname,'../../src/modules/report/report.routes.js'),'utf8');
 assert.equal((source.match(/auth,\s+requireReportTenant,/g)||[]).length,14);
});
