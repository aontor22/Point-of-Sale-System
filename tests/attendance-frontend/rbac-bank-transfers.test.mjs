import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware');
const resources=['bank','transfer'];
const routes={bank:'bank-accounts',transfer:'money-transfer'};
const actions=['view','create','update','delete','export'];
const keys=resources.flatMap(r=>actions.map(a=>`finance.${r}.${a}`));
test('bank and transfer permissions match server independently, including page and action mapping',()=>{
  for(const grant of [...keys,'finance.bank.manage','finance.transfer.manage','finance.expenses.view','finance.income.view','finance.view','finance.create','finance.update','finance.delete','finance.*','finance.manage','reports.export','*']) {
    const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
    for(const key of keys) assert.equal(hasPermission(key,user),backend.hasPermission(user,key),`${grant} -> ${key}`);
    for(const r of resources) assert.equal(canAccessPath(`/finance/${routes[r]}`,user),backend.hasPermission(user,`finance.${r}.view`));
  }
  for(const r of resources) for(const a of actions) assert.equal(getPermissionForUiAction(a,`/finance/${routes[r]}`),`finance.${r}.${a}`);
});
test('bank and transfer use guarded shared table actions and preserve the reconciliation lookup',()=>{
  const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
  const cfg=read('frontend/src/pages/finance&accounts/financeConfigs.jsx');
  const bank=cfg.slice(cfg.indexOf('  bankAccounts: {'),cfg.indexOf('  moneyTransfer: {'));
  const transfer=cfg.slice(cfg.indexOf('  moneyTransfer: {'),cfg.indexOf('  balanceSheet: {'));
  assert.ok(bank.includes('permissionScope: "finance.bank"'));assert.ok(!bank.includes('getOptions:'));
  assert.ok(transfer.includes('permissionScope: "finance.transfer"'));assert.ok(transfer.includes('getOptions: getTransferOptions'));
  assert.ok(transfer.includes('canEdit: (item) => item.status === "PENDING"'));assert.ok(transfer.includes('canDelete: (item) => item.status === "PENDING"'));
  const compliance=read('frontend/src/pages/finance&accounts/ComplianceControls.jsx');
  assert.ok(compliance.includes('read("finance.bank-reconciliations.create", getReconciliationBankOptions'));assert.ok(!compliance.includes('getBankAccounts('));
  const service=read('frontend/src/services/financeService.js');
  for(const path of ['money-transfer/options','bank-reconciliations/options'])assert.ok(service.includes(`/finance/${path}`));
  const app=read('frontend/src/App.jsx');
  for(const [scope,route] of Object.entries(routes))assert.ok(app.includes(`path="/finance/${route}" element={withPermission("finance.${scope}.view"`));
});
