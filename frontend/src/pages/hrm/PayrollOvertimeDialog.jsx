import { useEffect, useRef, useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canAll, getStoredUser } from "@/utils/permissions";
import { USER_KEY } from "@/services/authService";
import { REVIEW_READ, PAYROLL_OVERTIME_WRITE } from "@/utils/attendanceReview";
import { getPayrollOvertimeSummary, getPayrollOvertimeApplication, quotePayrollOvertime, applyPayrollOvertime } from "@/services/attendanceReviewService";
import { validHourlyRate, overtimeMonth, financialQuote, savedApplication, applicationPayload, mayQuote } from "@/utils/payrollOvertimeApplication";

const moneyRows = [["Basic salary","basicSalary"],["Allowances","allowances"],["Deductions","deductions"],["Net salary","netSalary"]];
function MoneyDetails({ quote }) {
  return <div className="space-y-2 rounded-md border p-3 text-sm" aria-label="Server financial amounts">
    <p>{`Approved overtime: ${quote.approvedMinutes} minutes`}</p>
    <p>{`Hourly rate (BDT): ${quote.hourlyRate}`}</p>
    <p className="font-semibold">{`Overtime amount (BDT): ${quote.overtimeAmount}`}</p>
    <div className="overflow-x-auto"><table className="w-full text-left"><thead><tr><th className="p-1">Amount (BDT)</th><th className="p-1 text-right">Before</th><th className="p-1 text-right">After</th></tr></thead><tbody>{moneyRows.map(([label,key])=><tr key={key}><th className="p-1 font-normal">{label}</th><td className="p-1 text-right tabular-nums">{quote.base[key]}</td><td className="p-1 text-right tabular-nums">{quote.result[key]}</td></tr>)}</tbody></table></div>
  </div>;
}
export default function PayrollOvertimeDialog({ item, onClose, onMutation }) {
  const [view,setView]=useState(null), [quote,setQuote]=useState(null), [rate,setRate]=useState(""), [reason,setReason]=useState(""), [confirmed,setConfirmed]=useState(false);
  const [busy,setBusy]=useState(""), [error,setError]=useState(""), [invalidated,setInvalidated]=useState(false);
  const active=useRef(null);
  const user=getStoredUser(), companyId=user?.companyId;
  const canRead=canAll(REVIEW_READ) && !!companyId && item.companyId === companyId;
  const self=user?.employeeId === item.employeeId;
  const canWrite=canRead && canAll(PAYROLL_OVERTIME_WRITE) && !self;
  useEffect(()=>{
    const cancel=()=>{active.current?.abort();active.current=null;setView(null);setQuote(null);setRate("");setReason("");setConfirmed(false);setBusy("");setInvalidated(true);setError("Session changed. Close and reopen this review.");};
    const storage=e=>{if(e.key===USER_KEY||e.key===null)cancel();};
    window.addEventListener("zensoft:auth-changed",cancel);window.addEventListener("storage",storage);
    return ()=>{window.removeEventListener("zensoft:auth-changed",cancel);window.removeEventListener("storage",storage);active.current?.abort();active.current=null;};
  },[]);
  async function run(mode,task) {
    if(active.current||invalidated||!canRead) return;
    const controller=new AbortController();active.current=controller;setBusy(mode);setError("");
    const current=()=>active.current===controller&&!controller.signal.aborted;
    try { const result=await task(controller.signal);if(current()) result(); }
    catch(e) { if(current()) {setView(null);setQuote(null);setConfirmed(false);setError(mode==="apply"?"Application not confirmed. Reload overtime details before trying again; the server may already have saved it.":e?.response?.status===403?"You do not have permission for this operation.":e?.response?.status===409?"Payroll requires review. Reload overtime details before continuing.":"Unable to load valid overtime details. Reload and try again.");if(mode==="apply")onMutation(false); } }
    finally {if(current()){active.current=null;setBusy("");}}
  }
  const reload=()=>{
    if(active.current)return;
    setView(null);setQuote(null);setRate("");setReason("");setConfirmed(false);
    void run("load",async signal=>{
      const state=await getPayrollOvertimeApplication(item.id,signal);
      if(typeof state?.editable!=="boolean")throw new Error("Invalid state");
      if(state.application!==null){const app=savedApplication(state,item,companyId);if(!app||state.editable)throw new Error("Invalid application");return ()=>{setView({app});if(!item.overtimeApplied)onMutation(true);};}
      const summary=overtimeMonth(await getPayrollOvertimeSummary(item.id,signal),item);
      if(!summary)throw new Error("Invalid summary");
      return ()=>setView({summary,editable:state.editable});
    });
  };
  const eligible=canWrite&&!invalidated&&mayQuote(view?.summary,view?.editable);
  const requestQuote=()=>{
    if(!eligible||!validHourlyRate(rate)||active.current||!canAll(PAYROLL_OVERTIME_WRITE))return;
    setQuote(null);setConfirmed(false);
    void run("quote",async signal=>{
      const result=financialQuote(await quotePayrollOvertime(item.id,rate,signal),item,companyId,rate,view.summary);
      if(!result)throw new Error("Invalid quote");
      return ()=>setQuote(result);
    });
  };
  const payload=applicationPayload(quote,rate,reason,confirmed);
  const submit=e=>{
    e.preventDefault();
    if(!eligible||!payload||active.current||!canAll(PAYROLL_OVERTIME_WRITE))return;
    setQuote(null);setConfirmed(false);setView(null);setReason("");
    void run("apply",async signal=>{
      const response=await applyPayrollOvertime(item.id,payload,signal), app=savedApplication(response,item,companyId);
      if(!app||typeof response.created!=="boolean"||app.quoteToken!==payload.quoteToken||app.reason!==payload.reason||app.appliedById!==user.id||app.quote.hourlyRate!==payload.hourlyRate)throw new Error("Invalid application");
      return ()=>{setView({app});onMutation(true);};
    });
  };
  return <Dialog open onOpenChange={open=>{if(!open&&busy!=="apply")onClose();}}>
    <DialogContent data-no-translate="" showCloseButton={busy!=="apply"} className="sm:max-w-2xl max-h-[90vh] overflow-y-auto min-w-0 grid-cols-1">
      <DialogHeader><DialogTitle>Payroll overtime application</DialogTitle><DialogDescription>{`${item.employee?.fullName||"Employee"} · ${item.payrollMonth}`}</DialogDescription></DialogHeader>
      <p className="text-sm text-muted-foreground">Only approved overtime can be added. All amounts are in stored base currency BDT, not the selected display currency. Applying changes allowances and net salary once; it does not post a journal or pay the employee.</p>
      {canRead&&!invalidated&&<Button variant="outline" disabled={!!busy} onClick={reload}>{busy?"Working…":view?"Refresh overtime details":"Load overtime details"}</Button>}
      {!canRead&&<p role="alert">Review permission required.</p>}
      {error&&<p role="alert" className="text-sm text-destructive">{error}</p>}
      {canRead&&!invalidated&&view?.app&&<section className="space-y-2 min-w-0" aria-label="Saved overtime application"><h3 className="font-semibold">Overtime already applied</h3><p className="text-sm">{`Saved review: ${view.app.quote.evidence.summary.candidateMinutes} candidate minutes · ${view.app.quote.evidence.summary.rejectedMinutes} rejected or unapproved minutes`}</p><MoneyDetails quote={view.app.quote}/><p className="break-words text-sm">{`Reason: ${view.app.reason}`}</p><p className="break-all text-sm">{`Applied by: ${view.app.appliedById}`}</p><p className="break-words text-sm">{`Applied at (UTC): ${view.app.appliedAt}`}</p><p className="text-sm">This application is read-only. Use the existing Finance workflow for accrual and payment.</p></section>}
      {canRead&&!invalidated&&view?.summary&&<section className="space-y-3 min-w-0" aria-label="Monthly overtime summary">
        <div className="grid grid-cols-2 gap-2 text-sm">{[["Candidate minutes","candidateMinutes"],["Approved minutes","approvedMinutes"],["Rejected or unapproved minutes","rejectedMinutes"],["Pending review minutes","pendingMinutes"]].map(([label,key])=><div key={key} className="rounded-md border p-2 min-w-0"><p className="text-muted-foreground break-words">{label}</p><p className="font-semibold">{view.summary.summary[key]}</p></div>)}</div>
        <p className="text-sm text-muted-foreground">Recorded attendance only; missing dates do not prove absence. Review all recorded attendance before applying.</p>
        {!eligible?<p className="text-sm">{self?"You cannot apply overtime to your own payroll.":!canWrite?"Read-only review. Overtime application permissions are required.":"Not eligible: payroll is locked, month is open, no approved minutes, or records require review."}</p>:<form className="space-y-3" onSubmit={submit}>
          <label className="block text-sm font-medium">Hourly overtime rate (BDT)<Input aria-label="Hourly overtime rate (BDT)" inputMode="decimal" className="mt-1" value={rate} disabled={!!busy} onChange={e=>{setRate(e.target.value);setQuote(null);setConfirmed(false);}} maxLength={12}/></label>
          <Button type="button" variant="outline" disabled={!!busy||!validHourlyRate(rate)} onClick={requestQuote}>Calculate overtime quote</Button>
          {quote&&<><MoneyDetails quote={quote.quote}/><label className="block text-sm font-medium">Application reason<Input aria-label="Application reason" className="mt-1" value={reason} onChange={e=>{setReason(e.target.value);setConfirmed(false);}} maxLength={500} disabled={!!busy}/></label><label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={confirmed} disabled={!!busy} onChange={e=>setConfirmed(e.target.checked)}/> I confirm existing allowances exclude this overtime and I approve this final salary adjustment.</label><Button type="submit" disabled={!!busy||!payload}>Apply approved overtime</Button><p className="text-xs text-muted-foreground">The applied payroll cannot be edited or deleted through ordinary payroll actions. Verify the quote and rate before confirming.</p></>}
        </form>}
      </section>}
    </DialogContent>
  </Dialog>;
}
