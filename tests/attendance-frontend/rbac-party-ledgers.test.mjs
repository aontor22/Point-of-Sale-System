import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission,canAccessPath,canAccessSidebarItem} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware');
const keys=['customer','supplier'].flatMap(type=>['view','export'].map(action=>`ledgers.${type}.${action}`));
const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('ledger page and sidebar allow either independent view and match backend grant shapes',()=>{
  for(const grant of [...keys,'finance.view','finance.create','finance.*','finance.manage','reports.export','customers.view','suppliers.view','ledgers.*','ledgers.manage','*']){
    const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
    for(const key of keys) assert.equal(hasPermission(key,user),backend.hasPermission(user,key));
    const allowed=keys.filter(k=>k.endsWith('.view')).some(k=>backend.hasPermission(user,k));
    assert.equal(canAccessPath('/finance/party-ledger',user),allowed);
    assert.equal(canAccessSidebarItem({path:'/finance/party-ledger'},user),allowed);
  }
  assert.ok(read('frontend/src/App.jsx').includes('withPermission(["ledgers.customer.view", "ledgers.supplier.view"], <PartyLedger />)'));
});
test('ledger tabs, export, print and settlement controls use explicit scoped authorization',()=>{
  const ui=read('frontend/src/pages/finance&accounts/PartyLedger.jsx');
  for(const fragment of ['useState(canViewCustomers ? "CUSTOMER" : "SUPPLIER")','{canViewCustomers && <Button','{canViewSuppliers && <Button','if (!canViewLedger(value)) return;','if (!canSettleLedger(partyType, form.type) || !selectedPartyId || saving) return;','open={settlementOpen && canSettle}','{canExport && <Button','export: 1','checkAccess();','sameOwner(owner, getStoredUser())','canViewLedger(type) && hasPermission(ledgerPermission(type, "export"))']) assert.ok(ui.includes(fragment),fragment);
});
