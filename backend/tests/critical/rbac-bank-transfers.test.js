const test = require('node:test');
const assert = require('node:assert/strict');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { requireBankExport, requireTransferExport } = require('../../src/modules/finance/finance-transaction-access.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const resources = ['bank', 'transfer'];
const actions = ['view', 'create', 'update', 'delete', 'export'];
const keys = resources.flatMap(resource => actions.map(action => `finance.${resource}.${action}`));
const user = (...grants) => ({companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
function invoke(middleware, req) {
  const result = {status:200};
  const res = {status(status){result.status=status;return this;},json(body){result.body=body;return this;}};
  middleware(req,res,error=>{if(error)throw error;result.passed=true;});
  return result;
}
test('bank and transfer grants are independent; broad finance grants never imply export',()=>{
  assert.equal(PERMISSION_CATALOG.length,219);
  for(const grant of [...keys,'finance.expenses.view','finance.income.view','finance.view','finance.create','finance.update','finance.delete','finance.bank.manage','finance.transfer.manage','finance.*','finance.manage','reports.export','*']) {
    for(const key of keys) {
      const expected=grant===key||grant==='*'||(!key.endsWith('.export')&&['finance.*','finance.manage'].includes(grant));
      assert.equal(hasPermission(user(grant),key),expected,`${grant} -> ${key}`);
    }
  }
  for(const key of keys) assert.equal(PERMISSION_CATALOG.filter(row=>row.key===key).length,1);
});
test('explicit bank and transfer export guards reject malformed requests and opposite resource grants',()=>{
  for(const [resource,guard] of [['bank',requireBankExport],['transfer',requireTransferExport]]) {
    const key=`finance.${resource}.export`;
    for(const grant of [...keys,'finance.*','finance.manage','reports.export','*']) {
      assert.equal(Boolean(invoke(guard,{query:{export:'1'},user:user(grant)}).passed),grant===key||grant==='*');
    }
    for(const invalid of ['2',['1'],{},'true','']) assert.equal(invoke(guard,{query:{export:invalid},user:user('*')}).status,400);
    assert.equal(invoke(guard,{query:{},user:user()}).passed,true);
  }
});
test('bank account choices contain only company-scoped ID and display names; live joins are tenant-scoped',async()=>{
  const Module=require('node:module');
  const filename=require.resolve('../../src/modules/finance/finance.controller');
  const original=Module._load;
  const choices=[{id:'account-a',accountName:'Local account',bankName:'Local bank'}];
  const db={bankAccount:{findMany:async args=>{assert.deepEqual(args.where,{companyId:'a'});assert.deepEqual(args.select,{id:true,accountName:true,bankName:true});return choices;}}};
  let controller;
  try {
    delete require.cache[filename];
    Module._load=function(request,parent,...args){
      if(parent?.filename===filename){
        if(request==='../../config/prisma')return db;
        if(['./accounting.service','./planning.service','./financeOperations.service','../../utils/settingsPolicy'].includes(request))return {};
      }
      return original.call(this,request,parent,...args);
    };
    controller=require(filename);
  }finally{Module._load=original;delete require.cache[filename];}
  const result={};const res={status(code){result.code=code;return this;},json(value){result.body=value;return this;}};
  await controller.getBankChoiceOptions({user:{companyId:'a'}},res,error=>{throw error;});
  assert.equal(result.code,200);assert.deepEqual(result.body.data,{bankAccounts:choices});
  const source=require('node:fs').readFileSync(filename,'utf8');
  const transfer=source.slice(source.indexOf('const getMoneyTransfers ='),source.indexOf('const createMoneyTransfer ='));
  for(const alias of ['fa','ta'])assert.equal(transfer.split(`AND ${alias}."companyId"=mt."companyId"`).length-1,2);
});
