const test = require('node:test');
const assert = require('node:assert/strict');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { requireLedgerPartyView, requireLedgerExport } = require('../../src/modules/ledger/ledger-access.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const keys = ['customer','supplier'].flatMap(type => ['view','export'].map(action => `ledgers.${type}.${action}`));
const user = (...grants) => ({companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
function invoke(middleware, req) {
  let result = {status:200};
  const res = {status(status){result.status=status;return this;},json(body){result.body=body;return this;}};
  middleware(req,res,error=>{if(error)throw error;result.passed=true;});
  return result;
}
test('party ledger view and export grants are independent, catalogued and not finance aliases',()=>{
  assert.equal(PERMISSION_CATALOG.length,193);
  for(const grant of [...keys,'finance.view','finance.create','finance.*','finance.manage','customers.view','suppliers.view','reports.export','ledgers.*','ledgers.manage','*']) {
    for(const key of keys) assert.equal(hasPermission(user(grant),key),[key,'ledgers.*','ledgers.manage','*'].includes(grant));
  }
  for(const key of keys) assert.equal(PERMISSION_CATALOG.filter(row=>row.key===key).length,1);
});
test('party guards fail closed on opposite, absent or malformed type and explicit export',()=>{
  for(const type of ['CUSTOMER','SUPPLIER']) {
    const other=type==='CUSTOMER'?'supplier':'customer';
    const view=`ledgers.${type.toLowerCase()}.view`, exp=`ledgers.${type.toLowerCase()}.export`;
    for(const method of ['GET','POST']) {
      const req={method,query:{partyType:type},body:{partyType:type},user:user(view)};
      assert.equal(invoke(requireLedgerPartyView,req).passed,true);
      req.user=user(`ledgers.${other}.view`);assert.equal(invoke(requireLedgerPartyView,req).status,403);
      req.user=user(exp);assert.equal(invoke(requireLedgerPartyView,req).status,403);
    }
    const req={method:'GET',query:{partyType:type,export:'1'},user:user(view)};
    assert.equal(invoke(requireLedgerExport,req).status,403);
    req.user=user(view,exp);assert.equal(invoke(requireLedgerExport,req).passed,true);
    req.query.export=['1','0'];assert.equal(invoke(requireLedgerExport,req).status,400);
  }
  for(const partyType of [undefined,'', 'UNKNOWN', ['CUSTOMER'], {type:'CUSTOMER'}]) assert.equal(invoke(requireLedgerPartyView,{method:'GET',query:{partyType},user:user('*')}).status,400);
});
