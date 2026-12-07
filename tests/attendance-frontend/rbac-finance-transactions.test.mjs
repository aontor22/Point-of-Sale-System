import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,getPermissionForUiAction} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware');
const resources=['expenses','income'];
const actions=['view','create','update','delete','export'];
const keys=resources.flatMap(r=>actions.map(a=>`finance.${r}.${a}`));
test('expense and income permissions match server independently, including page and action mapping',()=>{
  for(const grant of [...keys,'finance.view','finance.create','finance.update','finance.delete','finance.*','finance.manage','reports.export','*']) {
    const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
    for(const key of keys) assert.equal(hasPermission(key,user),backend.hasPermission(user,key),`${grant} -> ${key}`);
    for(const r of resources) assert.equal(canAccessPath(`/finance/${r}`,user),backend.hasPermission(user,`finance.${r}.view`));
  }
  for(const r of resources) for(const a of actions) assert.equal(getPermissionForUiAction(a,`/finance/${r}`),`finance.${r}.${a}`);
});
test('only expense and income opt into guarded shared table actions and scoped options',()=>{
  const read=p=>fs.readFileSync(new URL(`../../${p}`,import.meta.url),'utf8');
  const ui=read('frontend/src/pages/finance&accounts/FinanceTablePage.jsx');
  const cfg=read('frontend/src/pages/finance&accounts/financeConfigs.jsx');
  const service=read('frontend/src/services/financeService.js');
  for(const r of resources) assert.ok(cfg.includes(`permissionScope: "finance.${r}"`));
  assert.equal((cfg.match(/permissionScope:/g)||[]).length,2);
  for(const fragment of ['getExpenseOptions','getIncomeOptions']) assert.ok(cfg.includes(fragment));
  for(const r of resources) assert.ok(service.includes(`/finance/${r}/options`));
  for(const fragment of ['!allowed(mode === "add" ? "create" : "update")','!allowed("delete")','!allowed("export")','config.updateItem && canUpdate','config.deleteItem && canDelete','config.createItem && canCreate','canExport && <ButtonComponent','export: "1"','ensureExport();','open={editOpen && canUpdate}']) assert.ok(ui.includes(fragment),fragment);
});
