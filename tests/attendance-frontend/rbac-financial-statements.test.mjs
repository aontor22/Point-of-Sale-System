import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware');
const resources=['balance-sheet','trial-balance','cash-flow','account-statement'];
const keys=[...resources.flatMap(r=>['view','export'].map(a=>`finance.${r}.${a}`)),'finance.profit-loss.view'];
test('financial statement permissions match server and independent route/action mappings',()=>{
 for(const grant of [...keys,'finance.view','finance.update','finance.bank.view','reports.export','finance.*','finance.manage','*']){
  const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
  for(const key of keys)assert.equal(hasPermission(key,user),backend.hasPermission(user,key),`${grant} -> ${key}`);
  for(const r of resources)assert.equal(canAccessPath(`/finance/${r}`,user),backend.hasPermission(user,`finance.${r}.view`));
 }
 for(const r of resources)for(const a of ['view','export'])assert.equal(getPermissionForUiAction(a,`/finance/${r}`),`finance.${r}.${a}`);
});
test('statement pages guard exports, sync and combined accounting sections',()=>{
 const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
 const cfg=read('frontend/src/pages/finance&accounts/financeConfigs.jsx'),app=read('frontend/src/App.jsx');
 for(const r of resources){assert.ok(cfg.includes(`permissionScope: "finance.${r}"`));assert.ok(app.includes(`path="/finance/${r}" element={withPermission("finance.${r}.view"`));}
 const table=read('frontend/src/pages/finance&accounts/FinanceTablePage.jsx');assert.ok(table.includes('!hasPermission("finance.update")'));assert.ok(table.includes('export: "1"'));
 const setup=read('frontend/src/pages/finance&accounts/AccountingSetup.jsx');for(const name of ['profitLoss','balanceSheet','trialBalance','cashFlow'])assert.ok(setup.includes(`canStatement("${name}") && statements.${name}`));assert.ok(setup.includes('tab === "ledger" && canLedger'));assert.ok(setup.includes('!hasPermission("finance.account-statement.view")'));
});
