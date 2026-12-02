import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { canAll, getStoredUser } from "@/utils/permissions";
import { USER_KEY } from "@/services/authService";
import { knownMinutes } from "@/utils/attendanceDashboard";
import { REVIEW_READ, REVIEW_WRITE, overtimeReview, decisionPayload, payrollReview } from "@/utils/attendanceReview";
import { getOvertimeReview, saveOvertimeDecision, getPayrollAttendancePreview } from "@/services/attendanceReviewService";

const readable = v => String(v ?? "—").replaceAll("_", " ");
const minutes = knownMinutes;
const dateLabel = r => r.workDate || r.recordedDate.slice(0, 10);
function useReviewRequest() {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [invalidated, setInvalidated] = useState(false);
  const active = useRef(null);
  useEffect(() => {
    const cancel = () => { active.current?.abort(); active.current = null; setData(null); setBusy(false); setError("Session changed. Close and reopen this review."); setInvalidated(true); };
    const storage = event => { if (event.key === USER_KEY || event.key === null) cancel(); };
    window.addEventListener("zensoft:auth-changed", cancel);
    window.addEventListener("storage", storage);
    return () => { window.removeEventListener("zensoft:auth-changed", cancel); window.removeEventListener("storage", storage); active.current?.abort(); active.current = null; };
  }, []);
  async function run(task, writing = false) {
    if (active.current || invalidated) return;
    const controller = new AbortController(); active.current = controller;
    setBusy(true); setError(""); setData(null);
    const current = () => active.current === controller && !controller.signal.aborted;
    try {
      const result = await task(controller.signal);
      if (!result) throw new Error("Invalid server response");
      if (current()) setData(result);
    } catch (e) {
      if (current()) {
        const code = e?.response?.status;
        setError(writing ? "Decision not confirmed. Reload the review before trying again; the server may already have saved it." : code === 403 ? "You do not have permission to view this review." : code === 404 ? "Review unavailable. The record may no longer exist or the server may not support this feature." : code === 409 ? "This record requires administrator review before continuing." : "Unable to load a valid review. Try loading it again.");
      }
    } finally { if (current()) { active.current = null; setBusy(false); } }
  }
  return { data, busy, error, invalidated, run };
}
function Metric({ label, value }) {
  return <div className="min-w-0 rounded-md border p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="font-semibold break-words">{value}</p></div>;
}
export function OvertimeReviewDialog({ item, onClose }) {
  const { data, busy, error, invalidated, run } = useReviewRequest();
  const [decision, setDecision] = useState("APPROVED");
  const [approved, setApproved] = useState("");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const user = getStoredUser();
  const self = user?.employeeId && user.employeeId === item.raw?.employeeId;
  const canRead = canAll(REVIEW_READ);
  const canWrite = canRead && canAll(REVIEW_WRITE) && !self;
  const payload = data?.eligible ? decisionPayload(decision, approved, reason, data.record.overtimeCandidateMinutes) : null;
  const reload = () => {
    setReason(""); setApproved(""); setDecision("APPROVED"); setConfirm(false);
    if (canAll(REVIEW_READ)) void run(async signal => overtimeReview(await getOvertimeReview(item.id, signal), item.id));
  };
  const submit = event => {
    event.preventDefault();
    if (!payload || !confirm || !canAll(REVIEW_WRITE) || self || busy || invalidated) return;
    setConfirm(false); setReason(""); setApproved("");
    void run(async signal => {
      const saved = overtimeReview(await saveOvertimeDecision(item.id, payload, signal), item.id);
      return saved?.decision?.decision === payload.decision && saved.decision.approvedMinutes === payload.approvedMinutes && saved.decision.reason === payload.reason ? saved : null;
    }, true);
  };
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent data-no-translate="" className="sm:max-w-xl max-h-[90vh] overflow-y-auto min-w-0 grid-cols-1">
      <DialogHeader><DialogTitle>Overtime review</DialogTitle><DialogDescription>{`${item.empName} · ${item.empDate}`}</DialogDescription></DialogHeader>
      <p className="text-sm text-muted-foreground">A final overtime decision records time only. It does not change salary, allowances or payments. A saved decision cannot be edited here.</p>
      {canRead && !invalidated && <Button variant="outline" disabled={busy} onClick={reload}>{busy ? "Loading or saving review…" : data ? "Refresh overtime review" : "Load overtime review"}</Button>}
      {!canRead && <p role="alert">Review permission required.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {canRead && !invalidated && data && <section aria-label="Overtime decision details" className="min-w-0 space-y-3">
        <div className="grid grid-cols-2 gap-2"><Metric label="Work date" value={dateLabel(data.record)} /><Metric label="Record state" value={readable(data.record.state)} /><Metric label="Net working time" value={minutes(data.record.netWorkMinutes)} /><Metric label="Overtime candidate" value={minutes(data.record.overtimeCandidateMinutes)} /></div>
        {data.decision ? <div className="space-y-2 rounded-md border p-3 text-sm"><h3 className="font-semibold">Final decision</h3><p>{readable(data.decision.decision)}</p><Metric label="Candidate at decision" value={minutes(data.decision.candidateMinutes)} /><Metric label="Approved overtime" value={minutes(data.decision.approvedMinutes)} />{data.record.overtimeCandidateMinutes !== data.decision.candidateMinutes && <p className="text-amber-700 dark:text-amber-300">Current calculation differs from the saved decision. Administrator review required.</p>}<p className="break-words">{`Reason: ${data.decision.reason}`}</p><p className="break-all">{`Reviewer ID: ${data.decision.decidedById}`}</p><p>{`Decided at (UTC): ${data.decision.decidedAt}`}</p></div> : !data.eligible ? <p>No valid overtime candidate is available for approval.</p> : !canWrite ? <p>{self ? "You cannot review your own overtime." : "Read-only review. Overtime approval permissions are required."}</p> : <form className="space-y-3" onSubmit={submit}>
          <label className="block text-sm font-medium">Decision<select aria-label="Decision" className="mt-1 block w-full rounded-md border bg-background p-2" value={decision} onChange={e => { setDecision(e.target.value); setConfirm(false); }}><option value="APPROVED">Approve overtime</option><option value="REJECTED">Reject overtime</option></select></label>
          {decision === "APPROVED" && <label className="block text-sm font-medium">Approved minutes<Input aria-label="Approved minutes" className="mt-1" type="number" min="1" max={data.record.overtimeCandidateMinutes} step="1" required value={approved} onChange={e => { setApproved(e.target.value); setConfirm(false); }} /><span className="text-xs text-muted-foreground">{`Maximum ${data.record.overtimeCandidateMinutes} minutes`}</span></label>}
          <label className="block text-sm font-medium">Decision reason<Input aria-label="Decision reason" className="mt-1" required maxLength={500} value={reason} onChange={e => { setReason(e.target.value); setConfirm(false); }} /></label>
          <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" checked={confirm} onChange={e => setConfirm(e.target.checked)} /> I confirm this final decision.</label>
          <Button type="submit" disabled={!payload || !confirm || busy}>Save final decision</Button>
        </form>}
      </section>}
    </DialogContent>
  </Dialog>;
}
const summaryFields = [["Recorded attendance", "records"], ["Completed records", "completed"], ["Legacy records", "legacy"], ["Checked in", "checkedIn"], ["Missing checkout", "missingCheckout"], ["Review required", "reviewRequired"], ["Known net working time", "netWorkMinutes"], ["Overtime candidates", "overtimeCandidateMinutes"], ["Known work records", "knownNetWorkRecords"], ["Overtime candidate records", "overtimeCandidateRecords"]];
export function PayrollAttendanceDialog({ item, onClose }) {
  const { data, busy, error, invalidated, run } = useReviewRequest();
  const canRead = canAll(REVIEW_READ);
  const reload = () => {
    if (canAll(REVIEW_READ)) void run(async signal => {
      const preview = payrollReview(await getPayrollAttendancePreview(item.id, signal), item.id);
      return preview?.payroll.employeeId === item.employeeId && preview.payroll.payrollMonth === item.payrollMonth ? preview : null;
    });
  };
  return <Dialog open onOpenChange={open => { if (!open) onClose(); }}>
    <DialogContent data-no-translate="" className="sm:max-w-3xl max-h-[90vh] overflow-y-auto min-w-0 grid-cols-1">
      <DialogHeader><DialogTitle>Payroll attendance preview</DialogTitle><DialogDescription>{`${item.employee?.fullName || "Employee"} · ${item.payrollMonth}`}</DialogDescription></DialogHeader>
      <p className="text-sm text-muted-foreground">Read-only recorded month. Unrecorded dates do not establish absence. Overtime candidates are not approved or payable amounts. No payroll values are changed.</p>
      {canRead && !invalidated && <Button variant="outline" disabled={busy} onClick={reload}>{busy ? "Loading preview…" : data ? "Refresh payroll preview" : "Load payroll preview"}</Button>}
      {!canRead && <p role="alert">Review permission required.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {canRead && !invalidated && data && <section aria-label="Recorded payroll month" className="min-w-0 space-y-3 text-sm">
        <p>{`Payroll month: ${data.payroll.payrollMonth}`}</p><p>{`Server snapshot (UTC): ${data.asOf}`}</p>
        <p className="font-medium">{data.payrollLocked ? "Payroll locked" : "Payroll pending and unposted"}</p>
        {data.reviewRequired && <p className="text-amber-700 dark:text-amber-300">Some recorded attendance requires review or has incomplete calculations.</p>}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{summaryFields.map(([label, key]) => <Metric key={key} label={label} value={key === "netWorkMinutes" ? data.summary.knownNetWorkRecords ? minutes(data.summary[key]) : "—" : key === "overtimeCandidateMinutes" ? data.summary.knownNetWorkRecords ? minutes(data.summary[key]) : "—" : data.summary[key]} />)}</div>
        {data.records.length === 0 ? <p>No attendance records in this payroll month.</p> : <div className="max-w-full overflow-x-auto"><table className="w-full text-left text-xs"><thead><tr>{["Work / recorded date", "State", "Source", "Net work", "Candidate overtime", "Late", "Early exit"].map(label => <th key={label} className="border-b p-2">{label}</th>)}</tr></thead><tbody>{data.records.map(r => <tr key={r.attendanceId}>{[dateLabel(r), readable(r.state), readable(r.source), minutes(r.netWorkMinutes), minutes(r.overtimeCandidateMinutes), minutes(r.lateMinutes), minutes(r.earlyExitMinutes)].map((value, index) => <td key={index} className="border-b p-2 whitespace-nowrap">{value}</td>)}</tr>)}</tbody></table></div>}
      </section>}
    </DialogContent>
  </Dialog>;
}
