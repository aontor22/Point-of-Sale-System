"use strict";
const { createHash } = require("node:crypto");
const { payrollOvertimeSummaryTx } = require("./payroll-overtime-summary.service");
const { monthBounds } = require("./payroll-attendance-preview.service");
const { payrollMutation } = require("./payroll-mutation-guard.service");
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const MAX_CENTS = 999999999999n; // Decimal(12,2)
const MAX_RATE_CENTS = 999999999n; // explicit technical bound, not a policy rate
const fields = ["basicSalary", "allowances", "deductions", "netSalary"];
const conflict = () => fail(409, "Overtime application requires review; refresh the quote");

function cents(value, statusCode = 409) {
  const s = typeof value === "string" ? value : value?.toString();
  if (typeof s !== "string" || !/^(0|[1-9]\d{0,9})(\.\d{1,2})?$/.test(s)) fail(statusCode, "Invalid payroll monetary value");
  const [whole, fraction = ""] = s.split(".");
  const n = BigInt(whole) * 100n + BigInt(fraction.padEnd(2, "0"));
  if (n > MAX_CENTS) fail(statusCode, "Payroll monetary value exceeds supported precision");
  return n;
}
function amount(n) { return `${n / 100n}.${String(n % 100n).padStart(2, "0")}`; }
function rateCents(value) {
  if (typeof value !== "string") fail(400, "Hourly rate must be a decimal string");
  const n = cents(value, 400);
  if (n <= 0n || n > MAX_RATE_CENTS) fail(400, "Hourly rate is outside the supported range");
  return n;
}
function moneyQuote(base, approvedMinutes, hourlyRate) {
  const b = Object.fromEntries(fields.map(k => [k, cents(base[k])]));
  if (b.basicSalary + b.allowances !== b.netSalary + b.deductions || b.basicSalary + b.allowances > MAX_CENTS) fail(409, "Payroll totals are not balanced");
  if (!Number.isSafeInteger(approvedMinutes) || approvedMinutes < 1 || approvedMinutes > 128 * 720) conflict();
  const rate = rateCents(hourlyRate);
  // Round exactly once, to the nearest minor unit, ties up (non-negative amounts).
  const added = (BigInt(approvedMinutes) * rate + 30n) / 60n;
  if (added === 0n || b.basicSalary + b.allowances + added > MAX_CENTS) fail(409, "Overtime amount is zero or exceeds payroll precision");
  return { hourlyRate: amount(rate), approvedMinutes, overtimeAmount: amount(added),
    base: Object.fromEntries(fields.map(k => [k, amount(b[k])])),
    result: { basicSalary: amount(b.basicSalary), allowances: amount(b.allowances + added), deductions: amount(b.deductions), netSalary: amount(b.netSalary + added) } };
}
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === "object") return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
  return value;
}
const digest = value => createHash("sha256").update(JSON.stringify(canonical(value))).digest("hex");
const same = (a,b) => digest(a) === digest(b);
const select = { id:true, companyId:true, employeeId:true, payrollMonth:true, basicSalary:true, allowances:true, deductions:true, netSalary:true,
  paymentStatus:true, paymentDate:true, accountingStatus:true, accrualJournalId:true, paymentJournalId:true, accruedAt:true, accountingPaidAt:true,
  paymentMethod:true, bankAccountId:true, overtimeApplication:true };
function editable(row) {
  return row.accountingStatus === "UNPOSTED" && row.paymentStatus === "PENDING" &&
    ["paymentDate","accrualJournalId","paymentJournalId","accruedAt","accountingPaidAt","paymentMethod","bankAccountId"].every(k => row[k] == null);
}
function checkArgs(args) {
  if (!validId(args.companyId)) fail(403, "Company context required");
  if (!validId(args.payrollId)) fail(400, "Invalid payroll ID");
  if (!(args.asOf instanceof Date) || !Number.isFinite(+args.asOf)) throw new Error("Server clock required");
}
async function readPayroll(tx,args) {
  const row = await tx.payroll.findFirst({where:{id:args.payrollId,companyId:args.companyId},select});
  if (!row) fail(404,"Payroll not found");
  const employee = await tx.employee.findFirst({where:{id:row.employeeId,companyId:args.companyId},select:{id:true}});
  if (!employee) fail(409,"Payroll employee requires company-scope review");
  return row;
}
function monthlyEvidence(summary) {
  // Snapshot only the reviewed candidate decisions, never passkey or raw punches.
  if (summary.reviewRequired || summary.summary.pendingRecords || summary.summary.pendingMinutes || summary.summary.approvedMinutes <= 0) fail(409,"All recorded attendance and overtime candidates must be reviewed first");
  return { summary:summary.summary, records:summary.records };
}
async function buildQuote(tx, row, args, rate) {
  if (!editable(row) || row.overtimeApplication != null) fail(409,"Payroll is locked or overtime is already applied");
  if (+args.asOf < +monthBounds(row.payrollMonth).end) fail(409,"Payroll month must have ended before applying overtime");
  const evidence = monthlyEvidence(await payrollOvertimeSummaryTx(tx,args));
  const quote = { version:1, companyId:row.companyId, payrollId:row.id, employeeId:row.employeeId, payrollMonth:row.payrollMonth,
    ...moneyQuote(row,evidence.summary.approvedMinutes,rate), evidence };
  return { quote, quoteToken:digest(quote) };
}
function validateAppliedPayroll(row) {
  const app = row.overtimeApplication;
  if (app == null) return null;
  const q = app.quote;
  if (app.version !== 1 || !q || q.version !== 1 || q.companyId !== row.companyId || q.payrollId !== row.id || q.employeeId !== row.employeeId || q.payrollMonth !== row.payrollMonth ||
      typeof app.quoteToken !== "string" || app.quoteToken !== digest(q) || !validId(app.appliedById) ||
      typeof app.appliedAt !== "string" || !Number.isFinite(Date.parse(app.appliedAt)) || typeof app.reason !== "string" || !app.reason.trim() || app.confirmBaseExcludesOvertime !== true ||
      !q.evidence || !Array.isArray(q.evidence.records) || q.evidence.records.length > 128 || q.evidence.summary?.approvedMinutes !== q.approvedMinutes) conflict();
  const computed = moneyQuote(q.base,q.approvedMinutes,q.hourlyRate);
  if (!same(computed,{hourlyRate:q.hourlyRate,approvedMinutes:q.approvedMinutes,overtimeAmount:q.overtimeAmount,base:q.base,result:q.result}) || fields.some(k => cents(row[k]) !== cents(q.result[k]))) conflict();
  return app;
}
async function assertAppliedOvertimeReadyForAccrual(tx,row,asOf) {
  const app = validateAppliedPayroll(row);
  if (!app) return;
  if (!editable(row)) fail(409,"Applied overtime payroll is not pending and unposted");
  if (+new Date(app.appliedAt) > +asOf) conflict();
  const evidence = monthlyEvidence(await payrollOvertimeSummaryTx(tx,{companyId:row.companyId,payrollId:row.id,asOf}));
  if (!same(evidence,app.quote.evidence)) fail(409,"Overtime decisions changed after application; payroll requires correction before accrual");
}
function input(body, applying) {
  const keys = applying ? ["hourlyRate","quoteToken","reason","confirmBaseExcludesOvertime"] : ["hourlyRate"];
  if (!body || typeof body !== "object" || Array.isArray(body) || Object.keys(body).length !== keys.length || keys.some(k=>!Object.hasOwn(body,k))) fail(400,"Invalid overtime application fields");
  const hourlyRate = amount(rateCents(body.hourlyRate));
  if (!applying) return {hourlyRate};
  if (typeof body.quoteToken !== "string" || !/^[a-f0-9]{64}$/.test(body.quoteToken) || body.confirmBaseExcludesOvertime !== true ||
    typeof body.reason !== "string" || !body.reason.trim() || [...body.reason.trim()].length > 500 || /[\u0000-\u001f\u007f]/.test(body.reason)) fail(400,"Quote, reason and base allowance confirmation are required");
  return {hourlyRate,quoteToken:body.quoteToken,reason:body.reason.trim(),confirmBaseExcludesOvertime:true};
}
async function getApplication(db,args) {
  checkArgs(args);
  return db.$transaction(async tx=>{
    const row = await readPayroll(tx,args);
    return { application:validateAppliedPayroll(row), editable:editable(row) && row.overtimeApplication == null };
  },{isolationLevel:"RepeatableRead"});
}
async function quoteApplication(db,args) {
  checkArgs(args);const data = input(args.body,false);
  return db.$transaction(async tx=>buildQuote(tx,await readPayroll(tx,args),args,data.hourlyRate),{isolationLevel:"RepeatableRead"});
}
async function applyOvertime(db,args) {
  checkArgs(args);const data = input(args.body,true);
  if (!validId(args.actorId) || !Number.isInteger(args.authVersion)) fail(403,"Active reviewer required");
  return payrollMutation(db,async tx=>{
    const locks = await tx.$queryRawUnsafe('SELECT "id" FROM "Payroll" WHERE "id"=$1 AND "companyId"=$2 FOR UPDATE',args.payrollId,args.companyId);
    if (!locks.length) fail(404,"Payroll not found");
    const row=await readPayroll(tx,args);
    const actor=await tx.user.findFirst({where:{id:args.actorId,companyId:args.companyId,status:"ACTIVE",authVersion:args.authVersion},select:{id:true,employeeId:true}});
    if (!actor || actor.employeeId === row.employeeId) fail(403,"An active reviewer other than the employee is required");
    const existing=validateAppliedPayroll(row);
    if(existing){
      if(existing.appliedById!==actor.id || existing.quoteToken!==data.quoteToken || existing.reason!==data.reason || existing.quote.hourlyRate!==data.hourlyRate) fail(409,"Overtime has already been applied; review the saved application");
      return {application:existing,created:false};
    }
    const fresh=await buildQuote(tx,row,args,data.hourlyRate);
    if(fresh.quoteToken!==data.quoteToken) conflict();
    const application={version:1,...fresh,reason:data.reason,confirmBaseExcludesOvertime:true,appliedById:actor.id,appliedAt:args.asOf.toISOString()};
    const updated=await tx.payroll.updateMany({where:{id:row.id,companyId:row.companyId,employeeId:row.employeeId,payrollMonth:row.payrollMonth,accountingStatus:"UNPOSTED",paymentStatus:"PENDING"},data:{allowances:fresh.quote.result.allowances,netSalary:fresh.quote.result.netSalary,overtimeApplication:application}});
    if(updated.count!==1) conflict();
    return {application,created:true};
  });
}
function handler(operation) { return async(req,res,next)=>{try{
  res.setHeader("Cache-Control","no-store");
  const data=await operation(require("../../config/prisma"),{companyId:req.user?.companyId,payrollId:req.params.id,actorId:req.user?.id,authVersion:req.user?.authVersion,asOf:new Date(),body:req.body});
  return res.status(data.created ? 201 : 200).json({success:true,data});
}catch(error){next(error);}}; }
// General payroll readers need only the applied indicator; the full audit snapshot
// is available through the dual-permission application endpoint and authorized backup.
function publicPayroll(row) {
  const { overtimeApplication, ...rest } = row;
  return {
    ...rest,
    overtimeApplied: overtimeApplication != null,
    overtimeCorrectionApplied: Number(row.overtimeCorrectionCount || 0) > 0,
  };
}
module.exports={publicPayroll,moneyQuote,validateAppliedPayroll,assertAppliedOvertimeReadyForAccrual,getApplication,quoteApplication,applyOvertime,
  getPayrollOvertimeApplication:handler(getApplication),quotePayrollOvertimeApplication:handler(quoteApplication),applyPayrollOvertimeApplication:handler(applyOvertime)};
