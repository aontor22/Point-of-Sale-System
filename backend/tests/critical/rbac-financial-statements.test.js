const test = require('node:test');
const assert = require('node:assert/strict');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const access = require('../../src/modules/finance/finance-transaction-access.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const resources = ['balance-sheet','trial-balance','cash-flow','account-statement'];
const views = [...resources,'profit-loss'].map(r=>`finance.${r}.view`);
const keys = [...views,...resources.map(r=>`finance.${r}.export`)];
const user = (...grants) => ({companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
function invoke(middleware,req) {
 const result={status:200};const res={status(s){result.status=s;return this;},json(body){result.body=body;return this;}};
 middleware(req,res,error=>{if(error)throw error;result.passed=true;});return result;
}
test('statement view and export grants are independent, with explicit exports only',()=>{
 assert.equal(PERMISSION_CATALOG.length,289);
 for(const grant of [...keys,'finance.view','finance.update','finance.bank.view','finance.expenses.view','reports.export','finance.*','finance.manage','*'])for(const key of keys){
  assert.equal(hasPermission(user(grant),key),grant===key||grant==='*'||(!key.endsWith('.export')&&['finance.*','finance.manage'].includes(grant)),`${grant} -> ${key}`);
 }
 for(const key of keys)assert.equal(PERMISSION_CATALOG.filter(x=>x.key===key).length,1);
 for(const [i,name] of ['BalanceSheet','TrialBalance','CashFlow','AccountStatement'].entries()){
  const key=`finance.${resources[i]}.export`,guard=access[`require${name}Export`];
  for(const grant of [...keys,'reports.export','finance.*','finance.manage','*'])assert.equal(Boolean(invoke(guard,{query:{export:'1'},user:user(grant)}).passed),grant===key||grant==='*');
  for(const invalid of ['2',['1'],{},'true',''])assert.equal(invoke(guard,{query:{export:invalid},user:user('*')}).status,400);
  assert.equal(invoke(guard,{query:{},user:user()}).passed,true);
 }
});
test('combined statements return only granted sections, never honor caller company or autoSync overrides',async()=>{
 const Module=require('node:module'),filename=require.resolve('../../src/modules/finance/accounting.controller'),original=Module._load;
 const all={balanceSheet:{items:[1]},trialBalance:{items:[2]},cashFlow:{items:[3]},profitLoss:{items:[4]}};
 let controller;
 try{
  delete require.cache[filename];Module._load=function(request,parent,...args){if(parent?.filename===filename){if(request==='./accounting.service')return {getFinancialStatements:async args=>{assert.equal(args.companyId,'a');assert.equal(args.autoSync,false);return all;}};if(request==='./compliance.service')return {}; }return original.call(this,request,parent,...args);};controller=require(filename);
 }finally{Module._load=original;delete require.cache[filename];}
 for(const [name,scope] of Object.entries({balanceSheet:'balance-sheet',trialBalance:'trial-balance',cashFlow:'cash-flow',profitLoss:'profit-loss'})){
  let result;const res={status(code){assert.equal(code,200);return this;},json(body){result=body.data;return this;}};
  await controller.getStatements({query:{companyId:'foreign',autoSync:true},user:user(`finance.${scope}.view`)},res,error=>{throw error;});assert.deepEqual(result,{[name]:all[name]});
 }
});
test('OpenAPI access metadata protects both statement routes and aggregate response',()=>{
 const map=require('../../src/docs/route-access.generated.json');
 for(const r of resources){const a=map[`GET /finance/${r}`];assert.deepEqual(a.allOf,[`finance.${r}.view`]);assert.deepEqual(a.conditional,[{when:'export=1',allOf:[`finance.${r}.export`]}]);}
 assert.deepEqual(map['GET /finance/general-ledger'],map['GET /finance/account-statement']);
 assert.deepEqual(map['GET /finance/financial-statements'].anyOf,[[...views.filter(k=>k!=='finance.account-statement.view')]]);
});
