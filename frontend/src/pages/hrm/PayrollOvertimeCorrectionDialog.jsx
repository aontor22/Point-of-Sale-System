import { useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Clock3, History, RefreshCw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { canAll, getStoredUser } from "@/utils/permissions";
import { USER_KEY } from "@/services/authService";
import { REVIEW_READ, CORRECTION_REQUEST, CORRECTION_REVIEW, CORRECTION_APPLY } from "@/utils/attendanceReview";
import { savedApplication } from "@/utils/payrollOvertimeApplication";
import {
  applyPayrollOvertimeCorrection,
  getPayrollOvertimeCorrections,
  requestPayrollOvertimeCorrection,
  reviewPayrollOvertimeCorrection,
} from "@/services/payrollOvertimeCorrectionService";
import {
  correctionBaseline,
  correctionDifference,
  correctionHistory,
  correctionOvertimeAmount,
  correctionRequestPayload,
  correctionReviewPayload,
  validCorrectionApplication,
  validCorrectionMutation,
} from "@/utils/payrollOvertimeCorrection";
import { getPayrollOvertimeApplication as fetchPayrollOvertimeApplication } from "@/services/attendanceReviewService";

const statusLabel = value => String(value || "UNKNOWN").replaceAll("_", " ");
const dateLabel = value => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};
const moneyLabel = value => `BDT ${value}`;
const isBusyWrite = value => ["request", "review", "apply"].includes(value);

function Metric({ label, value }) {
  return <div className="min-w-0 rounded-md border p-3">
    <p className="text-xs text-muted-foreground">{label}</p>
    <p className="break-words font-semibold tabular-nums">{value}</p>
  </div>;
}
function Status({ value }) {
  const tone = value === "APPROVED" || value === "APPLIED" ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    : value === "REJECTED" ? "border-destructive/40 bg-destructive/10 text-destructive"
      : "border-amber-500/40 bg-amber-500/10 text-amber-700 dark:text-amber-300";
  return <span className={`inline-flex rounded-full border px-2 py-1 text-xs font-medium ${tone}`}>{statusLabel(value)}</span>;
}

export default function PayrollOvertimeCorrectionDialog({ item, onClose, onMutation }) {
  const [history, setHistory] = useState(null);
  const [baseline, setBaseline] = useState(null);
  const [minutes, setMinutes] = useState("");
  const [rate, setRate] = useState("");
  const [requestReason, setRequestReason] = useState("");
  const [reviewReason, setReviewReason] = useState("");
  const [requestConfirmed, setRequestConfirmed] = useState(false);
  const [reviewConfirmed, setReviewConfirmed] = useState(false);
  const [applyConfirmed, setApplyConfirmed] = useState(false);
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const [invalidated, setInvalidated] = useState(false);
  const active = useRef(null);
  const user = getStoredUser();
  const companyId = user?.companyId;
  const canRead = canAll(REVIEW_READ) && !!companyId && item.companyId === companyId;
  const self = !!user?.employeeId && user.employeeId === item.employeeId;
  const canAct = canRead && !self && !!user?.id;
  const canRequest = canAct && canAll(CORRECTION_REQUEST);
  const canReview = canAct && canAll(CORRECTION_REVIEW);
  const canApply = canAct && canAll(CORRECTION_APPLY);
  const canWrite = canRequest || canReview || canApply;

  useEffect(() => {
    const cancel = () => {
      active.current?.abort();
      active.current = null;
      setHistory(null);
      setBaseline(null);
      setBusy("");
      setInvalidated(true);
      setError("Session changed. Close and reopen this correction review.");
    };
    const storage = event => {
      if (event.key === USER_KEY || event.key === null) cancel();
    };
    window.addEventListener("zensoft:auth-changed", cancel);
    window.addEventListener("storage", storage);
    return () => {
      window.removeEventListener("zensoft:auth-changed", cancel);
      window.removeEventListener("storage", storage);
      active.current?.abort();
      active.current = null;
    };
  }, []);

  async function loadState(signal) {
    const [appState, rawHistory] = await Promise.all([
      fetchPayrollOvertimeApplication(item.id, signal),
      getPayrollOvertimeCorrections(item.id, signal),
    ]);
    if (!appState || typeof appState.editable !== "boolean") {
      throw new Error("Payroll overtime state is unavailable");
    }
    const validatedHistory = correctionHistory(rawHistory, item);
    const saved = appState.application
      ? savedApplication({ application: appState.application }, item, companyId)
      : null;
    if (!validatedHistory || (!!appState.application && !saved) ||
        validatedHistory.payroll.overtimeApplied !== !!saved ||
        (!saved && validatedHistory.receivedCorrections.length === 0)) {
      throw new Error("Invalid correction history");
    }
    const current = saved ? correctionBaseline(validatedHistory, saved) : null;
    if (saved && !current) throw new Error("Invalid correction baseline");
    return { application: saved, history: validatedHistory, baseline: current };
  }

  async function run(mode, task) {
    if (active.current || invalidated || !canRead) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(mode);
    setError("");
    const current = () => active.current === controller && !controller.signal.aborted;
    try {
      const result = await task(controller.signal);
      if (current()) {
        if (result?.history) setHistory(result.history);
        if (result?.baseline) {
          setBaseline(result.baseline);
          setMinutes(String(result.baseline.approvedMinutes));
          setRate(result.baseline.hourlyRate);
        }
      }
    } catch (e) {
      if (current()) {
        const code = e?.response?.status;
        setError(isBusyWrite(mode)
          ? "The server did not confirm this change. Refresh the correction history before retrying; the request may already have been saved."
          : code === 403 ? "You do not have permission to view this correction."
            : code === 404 ? "Payroll or correction history is unavailable."
              : code === 409 ? "Payroll requires review. Refresh the correction history before continuing."
                : "Unable to load a valid correction history. Try refreshing.");
      }
    } finally {
      if (current()) {
        active.current = null;
        setBusy("");
      }
    }
  }

  const reload = () => {
    if (active.current) return;
    setHistory(null);
    setBaseline(null);
    setRequestConfirmed(false);
    setReviewConfirmed(false);
    setApplyConfirmed(false);
    void run("load", loadState);
  };

  const sourceRows = history?.sourceCorrections || [];
  const receivedRows = history?.receivedCorrections || [];
  const openCorrection = sourceRows.find(row => row.status === "REQUESTED" || row.status === "APPROVED") || null;
  const candidateMinutes = baseline?.candidateMinutes ?? 0;
  const correctedAmount = baseline ? correctionOvertimeAmount(Number(minutes), rate) : null;
  const delta = correctedAmount !== null && baseline ? correctionDifference(correctedAmount, baseline.overtimeAmount) : null;
  const requestPayload = correctionRequestPayload(minutes, rate, requestReason, candidateMinutes, baseline);
  const requestReady = !!requestPayload && requestConfirmed && canRequest && !openCorrection && !busy;
  const reviewAllowed = !!openCorrection && openCorrection.status === "REQUESTED" &&
    canReview && openCorrection.requestedById !== user?.id;
  const applyAllowed = !!openCorrection && openCorrection.status === "APPROVED" &&
    canApply && openCorrection.reviewedById === user?.id &&
    (openCorrection.adjustmentAmount === "0.00" || !!history?.nextEligiblePayroll);

  const submitRequest = event => {
    event.preventDefault();
    if (!requestReady || active.current || !canAll(CORRECTION_REQUEST)) return;
    void run("request", async signal => {
      const response = await requestPayrollOvertimeCorrection(item.id, requestPayload, signal);
      if (!validCorrectionMutation(response, "REQUESTED", user.id)) throw new Error("Invalid saved correction request");
      setRequestConfirmed(false);
      setRequestReason("");
      onMutation?.();
      return loadState(signal);
    });
  };

  const submitReview = decision => {
    const payload = correctionReviewPayload(decision, reviewReason, reviewConfirmed);
    if (!payload || !reviewAllowed || active.current || !canAll(CORRECTION_REVIEW)) return;
    void run("review", async signal => {
      const response = await reviewPayrollOvertimeCorrection(openCorrection.id, payload, signal);
      const expected = decision === "APPROVE" ? "APPROVED" : "REJECTED";
      if (!validCorrectionMutation(response, expected, user.id) ||
          response.correction.reviewReason !== payload.reason) throw new Error("Invalid saved correction review");
      setReviewConfirmed(false);
      setReviewReason("");
      onMutation?.();
      return loadState(signal);
    });
  };

  const submitApply = () => {
    if (!applyAllowed || !applyConfirmed || active.current || !canAll(CORRECTION_APPLY)) return;
    void run("apply", async signal => {
      const response = await applyPayrollOvertimeCorrection(openCorrection.id, signal);
      if (!validCorrectionApplication(response, user.id, openCorrection.adjustmentAmount)) {
        throw new Error("Invalid correction application response");
      }
      setApplyConfirmed(false);
      onMutation?.();
      return loadState(signal);
    });
  };

  const isWriting = isBusyWrite(busy);
  return <Dialog open onOpenChange={open => { if (!open && !isWriting) onClose(); }}>
    <DialogContent data-no-translate="" showCloseButton={!isWriting} className="sm:max-w-3xl max-h-[90vh] overflow-y-auto min-w-0 grid-cols-1">
      <DialogHeader>
        <DialogTitle>Overtime correction history</DialogTitle>
        <DialogDescription>{`${item.employee?.fullName || "Employee"} · ${item.payrollMonth}`}</DialogDescription>
      </DialogHeader>
      <p className="text-sm text-muted-foreground">
        Corrections never rewrite the original applied payroll. An approved difference is applied to the next eligible, unposted payroll for the same employee. A negative difference reduces the overtime allowance, not tax or withholding deductions.
      </p>
      {canRead && !invalidated && <Button variant="outline" disabled={!!busy} onClick={reload}>
        <RefreshCw className="size-4" />{busy ? "Working…" : history ? "Refresh correction history" : "Load correction history"}
      </Button>}
      {!canRead && <p role="alert">Payroll review permission required.</p>}
      {invalidated && <p role="alert">Session changed. Close this dialog and reopen it with the current account.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      {canRead && !invalidated && history && <>
        {baseline ? <section className="space-y-3" aria-label="Current applied overtime baseline">
          <h3 className="font-semibold">Current approved overtime baseline</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Metric label="Approved minutes" value={baseline.approvedMinutes} />
            <Metric label="Attendance candidates" value={baseline.candidateMinutes} />
            <Metric label="Hourly rate" value={moneyLabel(baseline.hourlyRate)} />
            <Metric label="Overtime amount" value={moneyLabel(baseline.overtimeAmount)} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Metric label="Applied correction total" value={moneyLabel(history.payroll.overtimeCorrectionTotal)} />
            <Metric label="Applied correction count" value={history.payroll.overtimeCorrectionCount} />
            <Metric label="Payroll state" value={history.payroll.overtimeApplied ? "Overtime applied · read-only" : "Not applied"} />
          </div>
        </section> : <p className="rounded-md border p-3 text-sm text-muted-foreground">This payroll received an overtime correction from an earlier payroll. It is read-only for ordinary payroll edits and cannot originate a correction unless overtime was separately applied to this payroll.</p>}

        {openCorrection && <section className="space-y-3 rounded-lg border p-3" aria-label="Open overtime correction">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">Open correction · Revision {openCorrection.sourceRevision}</h3>
            <Status value={openCorrection.status} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Metric label="Original approved" value={`${openCorrection.originalApprovedMinutes} min`} />
            <Metric label="Corrected approved" value={`${openCorrection.correctedApprovedMinutes} min`} />
            <Metric label="Adjustment" value={moneyLabel(openCorrection.adjustmentAmount)} />
            <Metric label="Original overtime" value={moneyLabel(openCorrection.originalOvertimeAmount)} />
            <Metric label="Corrected overtime" value={moneyLabel(openCorrection.correctedOvertimeAmount)} />
            <Metric label="Requested at" value={dateLabel(openCorrection.requestedAt)} />
          </div>
          <p className="break-words text-sm"><strong>Request reason:</strong> {openCorrection.reason}</p>
          {openCorrection.status === "REQUESTED" && <>
            {!reviewAllowed
              ? <p className="text-sm text-muted-foreground">{openCorrection.requestedById === user?.id
                ? "You submitted this correction and cannot review your own request."
                : self ? "The employee cannot review their own correction."
                  : "Independent correction review permission is required."}</p>
              : <div className="space-y-3 border-t pt-3">
                <h4 className="font-medium">Independent review</h4>
                <label className="block text-sm font-medium">Review reason
                  <Input aria-label="Correction review reason" className="mt-1" value={reviewReason} maxLength={500} disabled={!!busy} onChange={event => { setReviewReason(event.target.value); setReviewConfirmed(false); }} />
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" className="mt-1" checked={reviewConfirmed} disabled={!!busy} onChange={event => setReviewConfirmed(event.target.checked)} />
                  I confirm that I independently reviewed the attendance and correction evidence.
                </label>
                <div className="flex flex-wrap gap-2">
                  <Button type="button" disabled={!correctionReviewPayload("APPROVE", reviewReason, reviewConfirmed) || !!busy} onClick={() => submitReview("APPROVE")}>Approve correction</Button>
                  <Button type="button" variant="destructive" disabled={!correctionReviewPayload("REJECT", reviewReason, reviewConfirmed) || !!busy} onClick={() => submitReview("REJECT")}>Reject correction</Button>
                </div>
              </div>}
          </>}
          {openCorrection.status === "APPROVED" && <>
            <p className="text-sm"><strong>Reviewed by:</strong> {openCorrection.reviewedById} · {dateLabel(openCorrection.reviewedAt)}</p>
            <p className="break-words text-sm"><strong>Review reason:</strong> {openCorrection.reviewReason}</p>
            {openCorrection.adjustmentAmount !== "0.00" && !history.nextEligiblePayroll
              ? <p className="flex items-start gap-2 text-sm text-amber-700 dark:text-amber-300"><Clock3 className="mt-0.5 size-4 shrink-0" />Approved and safely waiting. The correction can be applied when a later unposted payroll is available.</p>
              : !applyAllowed
                ? <p className="text-sm text-muted-foreground">Only the reviewer who approved this correction can apply it.</p>
                : <div className="space-y-3 border-t pt-3">
                  {history.nextEligiblePayroll && <Metric label="Next eligible payroll" value={history.nextEligiblePayroll.payrollMonth} />}
                  <label className="flex items-start gap-2 text-sm">
                    <input type="checkbox" className="mt-1" checked={applyConfirmed} disabled={!!busy} onChange={event => setApplyConfirmed(event.target.checked)} />
                    I confirm applying this exact approved overtime difference to the next eligible payroll.
                  </label>
                  <Button type="button" disabled={!applyConfirmed || !!busy} onClick={submitApply}>Apply approved correction</Button>
                </div>}
          </>}
        </section>}

        {!openCorrection && baseline && canRequest && !self && <section className="space-y-3 rounded-lg border p-3" aria-label="Request overtime correction">
          <div className="flex items-center gap-2"><History className="size-4" /><h3 className="font-semibold">Request a new correction</h3></div>
          <p className="text-sm text-muted-foreground">Enter the corrected approved minutes and hourly rate. The server recalculates the amount from the saved payroll basis; the original payroll is not edited.</p>
          <form className="space-y-3" onSubmit={submitRequest}>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium">Corrected approved minutes
                <Input aria-label="Corrected approved minutes" className="mt-1" type="number" min="0" max={candidateMinutes} step="1" value={minutes} disabled={!!busy} onChange={event => { setMinutes(event.target.value); setRequestConfirmed(false); }} />
                <span className="text-xs text-muted-foreground">{`Maximum ${candidateMinutes} validated attendance candidate minutes`}</span>
              </label>
              <label className="block text-sm font-medium">Corrected hourly rate (BDT)
                <Input aria-label="Corrected hourly rate (BDT)" className="mt-1" inputMode="decimal" value={rate} maxLength={13} disabled={!!busy} onChange={event => { setRate(event.target.value); setRequestConfirmed(false); }} />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <Metric label="Current overtime" value={moneyLabel(baseline.overtimeAmount)} />
              <Metric label="Corrected overtime preview" value={correctedAmount === null ? "—" : moneyLabel(correctedAmount)} />
              <Metric label="Difference preview" value={delta === null ? "—" : moneyLabel(delta)} />
            </div>
            <label className="block text-sm font-medium">Correction reason
              <Input aria-label="Correction reason" className="mt-1" value={requestReason} maxLength={500} disabled={!!busy} onChange={event => { setRequestReason(event.target.value); setRequestConfirmed(false); }} />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input type="checkbox" className="mt-1" checked={requestConfirmed} disabled={!!busy} onChange={event => setRequestConfirmed(event.target.checked)} />
              I confirm that the corrected minutes and hourly rate are supported by verified records.
            </label>
            <Button type="submit" disabled={!requestReady}>Submit correction request</Button>
            {!requestPayload && <p className="text-xs text-muted-foreground">Enter a valid change. The corrected minutes and rate must differ from the current approved baseline.</p>}
          </form>
        </section>}
        {baseline && self && <p className="text-sm text-muted-foreground">The employee cannot request, review or apply a correction to their own payroll.</p>}
        {baseline && !canWrite && !self && <p className="text-sm text-muted-foreground">Read-only history. Correction management permissions are required to request, review or apply changes.</p>}

        <section className="space-y-2" aria-label="Correction history">
          <h3 className="font-semibold">Source payroll correction history</h3>
          {sourceRows.length === 0 ? <p className="text-sm text-muted-foreground">No overtime corrections have been requested.</p> : sourceRows.map(row => <article key={row.id} className="space-y-2 rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong>{`Revision ${row.sourceRevision}`}</strong><Status value={row.status} /></div>
            <p>{`${row.originalApprovedMinutes} → ${row.correctedApprovedMinutes} approved minutes`}</p>
            <p>{`${moneyLabel(row.originalOvertimeAmount)} → ${moneyLabel(row.correctedOvertimeAmount)} · Difference ${moneyLabel(row.adjustmentAmount)}`}</p>
            <p className="break-words">{`Request: ${row.reason}`}</p>
            {row.reviewReason && <p className="break-words">{`Review: ${row.reviewReason}`}</p>}
            {row.targetPayrollId && <p className="break-all">{`Applied to payroll: ${row.targetPayrollId}`}</p>}
            <div className="space-y-1 border-t pt-2 text-xs text-muted-foreground">
              {row.events.map(event => <p key={event.id}>{`${statusLabel(event.event)} · ${dateLabel(event.createdAt)} · ${event.reason}`}</p>)}
            </div>
          </article>)}
        </section>

        {receivedRows.length > 0 && <section className="space-y-2" aria-label="Corrections received by this payroll">
          <h3 className="font-semibold">Corrections received by this payroll</h3>
          {receivedRows.map(row => <article key={row.id} className="rounded-md border p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2"><strong>{`Source payroll ${row.sourcePayrollMonth} · Revision ${row.sourceRevision}`}</strong><Status value={row.status} /></div>
            <p>{`Adjustment: ${moneyLabel(row.adjustmentAmount)}`}</p>
          </article>)}
        </section>}
      </>}
      {canRead && !invalidated && !history && <p className="flex items-start gap-2 text-sm text-muted-foreground"><AlertCircle className="mt-0.5 size-4" />Load the saved overtime correction history to continue.</p>}
      {history && history.sourceCorrections.some(row => row.status === "APPLIED") && <p className="flex items-center gap-2 text-xs text-muted-foreground"><CheckCircle2 className="size-4" />Original applied payroll history remains unchanged.</p>}
    </DialogContent>
  </Dialog>;
}
