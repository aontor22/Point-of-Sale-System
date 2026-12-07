import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
import {createReportGuard} from '../../frontend/src/utils/reportAccess.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware');
const {REPORT_KEYS,REPORT_OPTIONS}=require('../../backend/src/modules/report/report-access');
const paths=['sales-report','purchases-report','inventory-report','invoice-report','supplier-report','customer-report','product-report','expense-report','income-report','tax-report','profit-&-loss','annual-report'];
const keys=REPORT_KEYS.flatMap(k=>['view','export'].map(a=>`reports.${k}.${a}`));
const actor=(...grants)=>({id:'u',companyId:'a',authVersion:1,permissions:grants,role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
test('12 report routes, sidebar and actions independently match backend grants',()=>{
 for(const grant of [...keys,'reports.view','reports.export','reports.*','reports.manage','*','finance.profit-loss.view']){const u=actor(grant);for(const key of keys)assert.equal(hasPermission(key,u),backend.hasPermission(u,key));for(const [i,key] of REPORT_KEYS.entries()){const path=`/reports/${paths[i]}`;assert.equal(canAccessPath(path,u),backend.hasPermission(u,`reports.${key}.view`));assert.equal(canAccessSidebarItem({path},u),canAccessPath(path,u));}}
 for(const [i,key] of REPORT_KEYS.entries()){const path=`/reports/${paths[i]}`;for(const action of ['view','export'])assert.equal(getPermissionForUiAction(action,path),`reports.${key}.${action}`);assert.ok(new RegExp(`path="${path}"\\s+element=\\{withPermission\\("reports\\.${key}\\.view"`).test(read('frontend/src/App.jsx')));}
});
test('export guard requires both grants, prevents download after permission or identity changes',()=>{
 for(const key of REPORT_KEYS){let current=actor(`reports.${key}.view`,`reports.${key}.export`);const guard=createReportGuard(key,'export',()=>current);assert.ok(guard());for(const changed of [{...current,id:'other'},{...current,companyId:'other'},{...current,authVersion:2},actor(`reports.${key}.view`),actor(`reports.${key}.export`),null]){current=changed;assert.equal(guard(),false);} }
 assert.equal(createReportGuard('unknown','export',()=>actor('*'))(),false);
});
test('report page requests scoped options and export service checks before request and download',()=>{
 const page=read('frontend/src/pages/reports/ReportsTablePage.jsx'),service=read('frontend/src/services/reportService.js'),cfg=read('frontend/src/pages/reports/reportConfigs.js');assert.match(page,/getReportOptions\(config.reportKey\)/);assert.match(page,/downloadReportExport\(config.reportKey, format, filters, allowed\)/);assert.match(service,/if \(!allowed\(\)\) throw[\s\S]*link.click\(\)/);assert.match(service,/params: \{ reportKey \}/);for(const [i,key] of REPORT_KEYS.entries()){const start=cfg.indexOf(`reportKey: "${key}"`);const end=i===REPORT_KEYS.length-1?cfg.length:cfg.indexOf(`reportKey: "${REPORT_KEYS[i+1]}"`,start);const options=[...cfg.slice(start,end).matchAll(/optionKey: "([^"]+)"/g)].map(m=>m[1]);assert.deepEqual([...new Set(options)].sort(),[...REPORT_OPTIONS[key]].sort());}
});
