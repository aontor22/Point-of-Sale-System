import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {hasPermission} from '../../frontend/src/utils/permissions.js';
const require=createRequire(import.meta.url);
const backend=require('../../backend/src/middleware/permission.middleware');
const keys=["ledgers.customer.receipt", "ledgers.customer.refund", "ledgers.customer.adjust", "ledgers.supplier.payment", "ledgers.supplier.refund", "ledgers.supplier.adjust"];
test('settlement permissions match the backend and do not imply other actions',()=>{
  for(const grant of [...keys,'finance.create','finance.*','finance.manage','ledgers.*','ledgers.manage','*']) {
    const user={companyId:'a',permissions:[grant],role:{companyId:'a',status:true,permissions:[{permission:{key:grant}}]}};
    for(const key of keys) assert.equal(hasPermission(key,user),backend.hasPermission(user,key));
  }
});
test('settlement form filters choices and checks the selected action at submission',()=>{
  const ui=fs.readFileSync(new URL('../../frontend/src/pages/finance&accounts/PartyLedger.jsx',import.meta.url),'utf8');
  for(const key of keys) assert.ok(ui.includes(`"${key}"`));
  for(const fragment of ['allowedSettlementTypes(partyType).map','type: allowedSettlementTypes(partyType)[0]?.[0] || ""','if (!canSettleLedger(partyType, form.type) || !selectedPartyId || saving) return;', 'disabled={saving || !canSettleLedger(partyType, form.type)}','canViewLedger(party) && (type']) assert.ok(ui.includes(fragment),fragment);
});
