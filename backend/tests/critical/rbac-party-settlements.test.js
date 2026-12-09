const test = require('node:test');
const assert = require('node:assert/strict');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { requireLedgerPartyView, requireLedgerSettlement } = require('../../src/modules/ledger/ledger-access.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const cases = [["CUSTOMER", "CUSTOMER_RECEIPT", "ledgers.customer.receipt"], ["CUSTOMER", "CUSTOMER_REFUND", "ledgers.customer.refund"], ["CUSTOMER", "ADJUSTMENT", "ledgers.customer.adjust"], ["SUPPLIER", "SUPPLIER_PAYMENT", "ledgers.supplier.payment"], ["SUPPLIER", "SUPPLIER_REFUND", "ledgers.supplier.refund"], ["SUPPLIER", "ADJUSTMENT", "ledgers.supplier.adjust"]];
const keys = cases.map(row => row[2]);
const user = (...grants) => ({companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
function invoke(req) {
  const result = {status:200};
  const res = {status(status){result.status=status;return this;},json(body){result.body=body;return this;}};
  requireLedgerPartyView(req,res,()=>requireLedgerSettlement(req,res,()=>{result.passed=true;}));
  return result;
}
test('settlement action grants are explicit and require matching party view',()=>{
  assert.equal(PERMISSION_CATALOG.length,289);
  for (const [party,type,key] of cases) {
    const view=`ledgers.${party.toLowerCase()}.view`;
    for(const grant of [...keys,'finance.create','finance.*','finance.manage','ledgers.*','ledgers.manage','*']) {
      assert.equal(hasPermission(user(grant),key),grant===key||grant==='*');
      const result=invoke({method:'POST',body:{partyType:party,type},user:user(view,grant)});
      assert.equal(Boolean(result.passed),grant===key||grant==='*');
    }
    assert.equal(invoke({method:'POST',body:{partyType:party,type},user:user(key)}).status,403);
    assert.equal(PERMISSION_CATALOG.filter(row=>row.key===key).length,1);
  }
});
test('settlement guards reject malformed or mismatched operations and normalize valid strings',()=>{
  for (const type of [undefined,'','SUPPLIER_PAYMENT','SUPPLIER_REFUND',['CUSTOMER_RECEIPT'],{type:'CUSTOMER_RECEIPT'}])
    assert.equal(invoke({method:'POST',body:{partyType:'CUSTOMER',type},user:user('*')}).status,400);
  assert.equal(invoke({method:'POST',body:{partyType:' customer ',type:' customer_receipt '},user:user('ledgers.customer.view','ledgers.customer.receipt')}).passed,true);
});
