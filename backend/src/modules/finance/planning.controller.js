const s=require("./planning.service");
const ok=(res,data,message="Request completed successfully")=>res.status(200).json({success:true,message,data});
const made=(res,data,message)=>res.status(201).json({success:true,message,data});
const wrap=(fn)=>async(req,res,next)=>{try{await fn(req,res);}catch(e){next(e);}};
module.exports={
 getFixedAssets:wrap(async(req,res)=>ok(res,await s.listFixedAssets({...req.query,companyId:req.user.companyId}))),
 createFixedAsset:wrap(async(req,res)=>made(res,{fixedAsset:await s.createFixedAsset({companyId:req.user.companyId,userId:req.user.id,payload:req.body})},"Fixed asset created and posted")),
 depreciateAsset:wrap(async(req,res)=>ok(res,await s.depreciateAsset({companyId:req.user.companyId,userId:req.user.id,id:req.params.id,payload:req.body}),"Depreciation posted")),
 disposeAsset:wrap(async(req,res)=>ok(res,await s.disposeAsset({companyId:req.user.companyId,userId:req.user.id,id:req.params.id,payload:req.body}),"Fixed asset disposed")),
 getBudgets:wrap(async(req,res)=>ok(res,await s.listBudgets({...req.query,companyId:req.user.companyId}))),
 createBudget:wrap(async(req,res)=>made(res,{budget:await s.createBudget({companyId:req.user.companyId,userId:req.user.id,payload:req.body})},"Budget created")),
 updateBudget:wrap(async(req,res)=>ok(res,{budget:await s.updateBudget({companyId:req.user.companyId,id:req.params.id,payload:req.body})},"Budget updated")),
 approveBudget:wrap(async(req,res)=>ok(res,{budget:await s.approveBudget({companyId:req.user.companyId,userId:req.user.id,id:req.params.id,lock:Boolean(req.body.lock)})},req.body.lock?"Budget locked":"Budget approved")),
 getBudgetVariance:wrap(async(req,res)=>ok(res,await s.budgetVariance({companyId:req.user.companyId,budgetId:req.query.budgetId}))),
 getPayrollAccounting:wrap(async(req,res)=>ok(res,await s.listPayrollAccounting({...req.query,companyId:req.user.companyId}))),
 accruePayroll:wrap(async(req,res)=>ok(res,await s.accruePayroll({companyId:req.user.companyId,userId:req.user.id,id:req.params.id,payload:req.body}),"Payroll accrued")),
 payPayroll:wrap(async(req,res)=>ok(res,await s.payPayroll({companyId:req.user.companyId,userId:req.user.id,id:req.params.id,payload:req.body}),"Payroll paid and posted")),
};
