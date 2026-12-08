const test = require('node:test');
const assert = require('node:assert/strict');
const { hasPermission } = require('../../src/middleware/permission.middleware');
const { requireExpenseExport, requireIncomeExport } = require('../../src/modules/finance/finance-transaction-access.middleware');
const { PERMISSION_CATALOG } = require('../../src/modules/role/permission-catalog');
const resources = ['expenses', 'income'];
const actions = ['view', 'create', 'update', 'delete', 'export'];
const keys = resources.flatMap(resource => actions.map(action => `finance.${resource}.${action}`));
const user = (...grants) => ({companyId:'a',role:{companyId:'a',status:true,permissions:grants.map(key=>({permission:{key}}))}});
function invoke(middleware, req) {
  const result = {status:200};
  const res = {status(status){result.status=status;return this;},json(body){result.body=body;return this;}};
  middleware(req,res,error=>{if(error)throw error;result.passed=true;});
  return result;
}
test('finance transaction grants are independent; broad finance grants never imply export',()=>{
  assert.equal(PERMISSION_CATALOG.length,264);
  for(const grant of [...keys,'finance.view','finance.create','finance.update','finance.delete','finance.bank.manage','finance.transfer.manage','finance.*','finance.manage','reports.export','*']) {
    for(const key of keys) {
      const expected=grant===key||grant==='*'||(!key.endsWith('.export')&&['finance.*','finance.manage'].includes(grant));
      assert.equal(hasPermission(user(grant),key),expected,`${grant} -> ${key}`);
    }
  }
  for(const key of keys) assert.equal(PERMISSION_CATALOG.filter(row=>row.key===key).length,1);
});
test('explicit finance export guards reject malformed requests and opposite resource grants',()=>{
  for(const [resource,guard] of [['expenses',requireExpenseExport],['income',requireIncomeExport]]) {
    const key=`finance.${resource}.export`;
    for(const grant of [...keys,'finance.*','finance.manage','reports.export','*']) {
      assert.equal(Boolean(invoke(guard,{query:{export:'1'},user:user(grant)}).passed),grant===key||grant==='*');
    }
    for(const invalid of ['2',['1'],{},'true','']) assert.equal(invoke(guard,{query:{export:invalid},user:user('*')}).status,400);
    assert.equal(invoke(guard,{query:{},user:user()}).passed,true);
  }
});
test('transaction options and category validation are tenant-scoped, including historical category redaction',async()=>{
  const Module=require('node:module');
  const filename=require.resolve('../../src/modules/finance/finance.controller');
  const original=Module._load;
  const seen=[];
  const db={};
  for(const kind of ['expense','income']){
    const current={id:kind,companyId:'a',categoryId:'own',category:{id:'own',companyId:'a',name:'Local'},amount:25,expenseDate:new Date(),incomeDate:new Date()};
    db[`${kind}Category`]={findMany:async args=>{assert.deepEqual(args.where,{companyId:'a'});assert.deepEqual(args.select,{id:true,name:true});return [{id:'own',name:'Local'}];},findFirst:async args=>{assert.equal(args.where.companyId,'a');return args.where.id==='own'?{id:'own'}:null;}};
    db[kind]={findFirst:async()=>current,findMany:async args=>{assert.deepEqual(args.where.category,{is:{companyId:'a'}});assert.equal(args.where.OR[2].category.is.companyId,'a');return [{...current,categoryId:'foreign',category:{id:'foreign',companyId:'b',name:'Secret'}}];},count:async()=>1,aggregate:async()=>({_sum:{amount:25},_count:{id:1}}),create:async ({data})=>{seen.push(data);return {...current,...data};},update:async ({data})=>{seen.push(data);return {...current,...data};}};
  }
  let controller;
  try {
    delete require.cache[filename];
    Module._load=function(request,parent,...args){
      if(parent?.filename===filename){
        if(request==='../../config/prisma')return db;
        if(request==='./accounting.service')return {assertPeriodEditable:async()=>{},assertSourceMutable:async()=>{}};
        if(request==='./planning.service')return {assertBudgetAvailable:async()=>({allowed:true})};
        if(request==='./financeOperations.service')return {};
        if(request==='../../utils/settingsPolicy')return {getSettingsValues:async({defaults})=>defaults,toBoolean:v=>v,clampNumber:v=>v};
      }
      return original.call(this,request,parent,...args);
    };
    controller=require(filename);
  }finally{Module._load=original;delete require.cache[filename];}
  const call=async(handler,body={},query={})=>{const result={};const res={status(code){result.code=code;return this;},json(value){result.body=value;return this;}};await handler({user:{companyId:'a',id:'u'},params:{id:'row'},body,query},res,error=>{throw error;});return result;};
  for(const [kind,capital,plural,options] of [['expense','Expense','Expenses','expenseCategories'],['income','Income','Incomes','incomeCategories']]){
    const opt=await call(controller[`get${capital}Options`]);assert.deepEqual(Object.keys(opt.body.data).sort(),[options,'paymentMethods'].sort());
    const before=seen.length;
    for(const mode of ['create','update']){
      assert.equal((await call(controller[`${mode}${capital}`],{amount:25,categoryId:'foreign'})).code,400);
      assert.equal((await call(controller[`${mode}${capital}`],{amount:25,categoryId:['own']})).code,400);
    }
    assert.equal(seen.length,before);
    assert.equal((await call(controller[`create${capital}`],{amount:25,categoryId:'own'})).code,201);
    assert.equal((await call(controller[`update${capital}`],{amount:25,categoryId:'own'})).code,200);
    assert.equal(seen.at(-1).categoryId,'own');assert.ok(!('category' in seen.at(-1)));
    const row=(await call(controller[`get${plural}`],{},{categoryId:'own',search:'Secret'})).body.data.items[0];
    assert.equal(row.category,null);assert.equal(row.categoryId,null);
  }
});
