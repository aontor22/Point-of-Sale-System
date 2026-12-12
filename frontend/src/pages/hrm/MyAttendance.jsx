import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Fingerprint, RefreshCw, ShieldCheck, Clock3, KeyRound } from "lucide-react";
import ProductHeader from "@/components/ui/ProductHeader";
import Footer from "@/components/ui/Footer";
import { getCurrentUser, USER_KEY } from "@/services/authService";
import { canAccessMyAttendance, hasPermission } from "@/utils/permissions";
import { requestAttendanceCredential, supportsAttendancePasskeys } from "@/utils/attendanceWebAuthn";
import { attendanceCalendarDisplay } from "@/utils/attendanceCalendar";
import { getSelfAttendance, prepareAttendanceRegistration, verifyAttendanceRegistration,
  prepareAttendancePunch, verifyAttendancePunch, revokeAttendancePasskey } from "@/services/attendanceSelfService";

const panel = "min-w-0 rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-900 sm:p-5";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50";
const secondary = "inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-600 dark:hover:bg-slate-800 disabled:opacity-50";
const reasons = {
  READY: "Your next attendance action is available.",
  REVIEW_REQUIRED: "This attendance needs review by your administrator.",
  AMBIGUOUS_SHIFT: "Multiple shift windows match. Contact your administrator.",
  WAIT_FOR_CHECKOUT: "Refresh before checking out.",
  SHIFT_UNAVAILABLE: "No valid assigned shift is available. Contact your administrator.",
  OUTSIDE_CHECK_IN_WINDOW: "You are outside the permitted check-in window.",
  ATTENDANCE_EXISTS: "Attendance already exists for this work date.",
};
const actionName = purpose => purpose === "CHECK_IN" ? "Check in" : "Check out";
const readable = value => value ? String(value).replaceAll("_", " ") : "—";
function stamp(value, timeZone) {
  if (value == null || !Number.isFinite(+new Date(value))) return "—";
  try { return new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short", ...(timeZone && { timeZone }) }).format(new Date(value)); }
  catch { return "—"; }
}
const minutes = value => value == null ? "—" : `${Math.floor(value / 60)}h ${value % 60}m`;
function errorMessage(error) {
  if (error?.name === "NotAllowedError" || error?.name === "AbortError") return "Device verification was cancelled, timed out, or unavailable. Prepare a new request to try again.";
  if (error?.name === "InvalidStateError") return "This passkey may already be registered. Refresh your passkey list.";
  if (error?.name === "SecurityError" || error?.name === "NotSupportedError") return "This browser or site cannot perform device verification. Use an approved HTTPS address and supported browser.";
  const code = error?.response?.status;
  if (code === 404) return "Attendance or the requested passkey is unavailable. Contact your administrator if the feature is disabled.";
  if (code === 429) return "Too many requests. Try again later.";
  if (code >= 500 || !code) return "The request could not be confirmed. Refresh attendance before trying again.";
  return error?.response?.data?.message || "Attendance request rejected. Refresh and try again.";
}

function AttendancePortal() {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState("");
  const [prepared, setPrepared] = useState(null);
  const [form, setForm] = useState(null);
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const operation = useRef(null);
  const alive = useRef(true);
  const supported = supportsAttendancePasskeys();
  const canRegister = hasPermission("attendanceSelf.register");
  const canPunch = hasPermission("attendanceSelf.punch");

  useEffect(() => {
    alive.current = true;
    const cancel = () => {
      operation.current?.abort();
      operation.current = null;
      if (alive.current) { setStatus(null); setPrepared(null); setForm(null); setPassword(""); setBusy(""); setNotice(""); setError(""); }
    };
    const storageChanged = event => { if (event.key === USER_KEY || event.key === null) cancel(); };
    window.addEventListener("zensoft:auth-changed", cancel);
    window.addEventListener("storage", storageChanged);
    return () => {
      alive.current = false;
      window.removeEventListener("zensoft:auth-changed", cancel);
      window.removeEventListener("storage", storageChanged);
      operation.current?.abort(); operation.current = null;
    };
  }, []);

  async function run(label, task) {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(label); setError(""); setNotice("");
    const current = () => alive.current && operation.current === controller && !controller.signal.aborted;
    try { await task(controller.signal, current); }
    catch (e) { if (current()) { setError(errorMessage(e)); setStatus(null); setPrepared(null); } }
    finally { if (current()) { operation.current = null; setBusy(""); } }
  }
  const refresh = () => {
    setPrepared(null); setForm(null); setPassword("");
    return run("Loading attendance", async (signal, current) => {
      const result = await getSelfAttendance(signal);
      if (current()) setStatus(result);
    });
  };
  const preparePunch = () => hasPermission("attendanceSelf.punch") && run("Preparing attendance", async (signal, current) => {
    const result = await prepareAttendancePunch(status.nextAction, signal);
    if (current()) setPrepared({ ...result, registration: false });
  });
  function submitPassword(event) {
    event.preventDefault();
    if (operation.current || !password || !form) return;
    const secret = password;
    const selection = form;
    setPassword(""); setForm(null);
    run(selection.kind === "register" ? "Preparing registration" : "Revoking passkey", async (signal, current) => {
      if (selection.kind === "register") {
        if (!hasPermission("attendanceSelf.register")) return;
        const result = await prepareAttendanceRegistration(secret, signal);
        if (current()) setPrepared({ ...result, registration: true });
      } else {
        await revokeAttendancePasskey(selection.id, secret, signal);
        if (current()) { setStatus(null); setNotice("Passkey revoked. Refresh to see updated attendance access."); }
      }
    });
  }
  function verify() {
    if (!prepared || operation.current || !hasPermission(prepared.registration ? "attendanceSelf.register" : "attendanceSelf.punch")) return;
    const request = prepared;
    setPrepared(null);
    // run invokes its callback synchronously up to the first await; browser
    // credential creation/get is initiated by this explicit user gesture.
    run("Waiting for device verification", async (signal, current) => {
      const response = await requestAttendanceCredential(request.options, request.registration, signal);
      if (!current()) return;
      if (request.registration) await verifyAttendanceRegistration(request.challengeId, response, signal);
      else await verifyAttendancePunch(request.challengeId, response, signal);
      if (current()) {
        setStatus(null);
        setNotice(request.registration ? "Passkey registered successfully. Refresh to continue." : `${actionName(request.purpose)} recorded successfully. Refresh to view the saved record.`);
      }
    });
  }
  const blocked = Boolean(busy || prepared || form);
  const zone = status?.shift?.timeZone;
  const calendar = attendanceCalendarDisplay(status);
  const windowPolicy = status?.shift?.window;
  const history = Array.isArray(status?.history) ? status.history : [];
  const keys = Array.isArray(status?.passkeys) ? status.passkeys : [];
  const currentRecord = status?.workDate ? history.find(row => row.workDate === status.workDate) : null;
  return (
    <div className="space-y-4">
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="flex items-center gap-2 text-lg font-semibold"><Clock3 size={19} /> Attendance status</h2><p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Server time and work date are determined by the company attendance policy.</p></div>
          <button type="button" className={secondary} disabled={blocked} onClick={refresh}><RefreshCw size={16} /> {status ? "Refresh status" : "Load attendance"}</button>
        </div>
        {busy && <p role="status" className="mt-3 text-sm text-blue-600 dark:text-blue-300">{busy}…</p>}
        {error && <p role="alert" className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/30 dark:text-red-300">{error}</p>}
        {notice && <p role="status" className="mt-3 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">{notice}</p>}
        {!supported && <p className="mt-3 text-sm text-amber-700 dark:text-amber-300">Device verification needs a compatible browser and a secure HTTPS context. History remains available.</p>}
        {status && <>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[ ["Server time (at refresh)", stamp(status.serverTime, zone)], ["Work date", status.workDate || "—"], ["Assigned / active shift", status.shift?.name || "—"], ["Shift starts", stamp(windowPolicy?.startMs, zone)], ["Shift ends", stamp(windowPolicy?.endMs, zone)], ["On-time until", stamp(windowPolicy?.onTimeUntilMs, zone)], ["Check-in deadline", stamp(windowPolicy?.checkInClosesMs, zone)], ["Check-out deadline", stamp(windowPolicy?.checkOutClosesMs, zone)] ].map(([label,value]) => <div key={label} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs text-slate-500 dark:text-slate-400">{label}</p><p className="mt-1 break-words text-sm font-semibold">{value}</p></div>)}
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Shift timezone: {zone || "Browser local time for display"}{windowPolicy?.overnight ? " · Overnight shift" : ""}</p>
          {currentRecord && <dl className="mt-4 grid grid-cols-2 gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700 sm:grid-cols-4">{[["Status", readable(currentRecord.status)], ["Check-in", stamp(currentRecord.checkIn, zone)], ["Check-out", stamp(currentRecord.checkOut, zone)], ["Net work", minutes(currentRecord.workMinutes)]].map(([label,value]) => <div key={label}><dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt><dd className="break-words text-sm font-semibold">{value}</dd></div>)}</dl>}
          <p className="mt-4 text-sm">{reasons[status.reason] || "Refresh status or contact your administrator."}</p>
          {status.nextAction && !status.canPunch && <p className="mt-2 text-sm text-amber-700 dark:text-amber-300">A usable registered passkey is required.</p>}
          {canPunch && status.canPunch && ["CHECK_IN", "CHECK_OUT"].includes(status.nextAction) && <button type="button" className={`${primary} mt-4 w-full sm:w-auto`} disabled={blocked || !supported} onClick={preparePunch}><Fingerprint size={19} /> {`Prepare ${actionName(status.nextAction).toLowerCase()}`}</button>}
          <section aria-label="Calendar expectation" className="mt-4 min-w-0 rounded-lg border border-slate-200 p-3 dark:border-slate-700">
            <h3 className="text-sm font-semibold">Calendar expectation</h3>
            <p className={`mt-1 break-words text-sm font-medium ${calendar.review ? "text-amber-700 dark:text-amber-300" : "text-slate-900 dark:text-slate-100"}`}>{calendar.label}</p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{calendar.detail}</p>
          </section>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Calendar information is a current snapshot, not a historical attendance or payroll decision. Confirm the work date and action before verification.</p>
        </>}
        {prepared && <div className="mt-4 rounded-lg border border-blue-200 p-4 dark:border-blue-800">
          <h3 className="font-semibold">{prepared.registration ? "Register passkey" : actionName(prepared.purpose)}</h3>
          {!prepared.registration && <p className="mt-1 text-sm">Work date: {prepared.workDate}</p>}
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Use your device's verification prompt. Request expires at {stamp(prepared.expiresAt)} (browser time).</p>
          <div className="mt-3 flex flex-wrap gap-2"><button type="button" className={primary} disabled={!!busy || !supported || !(prepared.registration ? canRegister : canPunch)} onClick={verify}><Fingerprint size={18} /> Verify with device</button><button type="button" className={secondary} disabled={!!busy} onClick={() => setPrepared(null)}>Cancel</button></div>
        </div>}
      </section>
      {status && <>
        <section className={panel}>
          <h2 className="flex items-center gap-2 text-lg font-semibold"><ShieldCheck size={19} /> My passkeys</h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Your device may use fingerprint, face recognition or PIN. No raw biometric data is sent to the server. A passkey may be synced across devices.</p>
          <button type="button" className={`${primary} mt-4`} disabled={blocked || !supported || !status.canRegister || !canRegister} onClick={() => { setPassword(""); setForm({ kind: "register" }); }}><KeyRound size={17} /> Register passkey</button>
          {!keys.length && <p className="mt-3 text-sm">No active attendance passkeys.</p>}
          <div className="mt-3 space-y-2">{keys.map(key => <div key={key.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-700"><div className="min-w-0"><p className="text-sm font-semibold">{key.deviceType === "multiDevice" ? "Sync-capable passkey" : "Single-device credential"}</p><p className="text-xs text-slate-500 dark:text-slate-400">Registered: {stamp(key.createdAt)} · Last used: {stamp(key.lastUsedAt)}</p><p className="text-xs">{key.usableHere ? "Available for this site" : "Registered for another site"}{key.backedUp ? " · Backed up" : ""}</p></div><button type="button" className={`${secondary} text-red-700 dark:text-red-300`} disabled={blocked} onClick={() => { setPassword(""); setForm({ kind: "revoke", id: key.id }); }}>Revoke</button></div>)}</div>
          {form && <form onSubmit={submitPassword} className="mt-4 rounded-lg border border-slate-200 p-4 dark:border-slate-700">
            <h3 className="font-semibold">{form.kind === "register" ? "Confirm registration" : "Confirm revocation"}</h3>
            {form.kind === "revoke" && <p className="mt-2 text-sm">This passkey will no longer work for attendance and pending verification requests will be cancelled. History remains unchanged.</p>}
            <label className="mt-3 block text-sm font-medium" htmlFor="attendance-current-password">Current account password</label>
            <input id="attendance-current-password" type="password" autoComplete="current-password" required maxLength={1024} value={password} onChange={e => setPassword(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-300 bg-transparent p-3 dark:border-slate-600" />
            <div className="mt-3 flex flex-wrap gap-2"><button type="submit" className={primary} disabled={!password || !!busy}>Confirm</button><button type="button" className={secondary} onClick={() => { setPassword(""); setForm(null); }}>Cancel</button></div>
          </form>}
        </section>
        <section className={panel}>
          <h2 className="text-lg font-semibold">Recent attendance</h2><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Up to 30 records. Punch times use your browser's timezone. Legacy dates are shown as stored (UTC).</p>
          {!history.length && <p className="mt-4 text-sm">No attendance records yet.</p>}
          <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{history.map(record => <article key={record.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700"><div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{record.workDate || record.recordedDate?.slice(0,10) || "—"}</h3><span className="rounded bg-slate-100 px-2 py-1 text-xs dark:bg-slate-800">{readable(record.status)}</span></div><p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{record.calculationState ? readable(record.calculationState) : "Manual / legacy"}</p><dl className="mt-3 grid grid-cols-2 gap-2 text-sm">{[["Check-in", stamp(record.checkIn)], ["Check-out", stamp(record.checkOut)], ["Net work", minutes(record.workMinutes)], ["Late", minutes(record.lateMinutes)], ["Early exit", minutes(record.earlyExitMinutes)], ["Overtime candidate", minutes(record.overtimeCandidateMinutes)]].map(([label,value]) => <div key={label}><dt className="text-xs text-slate-500 dark:text-slate-400">{label}</dt><dd className="break-words font-medium">{value}</dd></div>)}</dl></article>)}</div>
        </section>
      </>}
    </div>
  );
}

export default function MyAttendance() {
  const user = getCurrentUser();
  const eligible = canAccessMyAttendance(user);
  return <div className="app-ui-surface min-w-0 space-y-5 text-slate-900 dark:text-slate-100">
    <ProductHeader title="My Attendance" breadcrumbs={[{ label: "HRM" }, { label: "My Attendance", active: true }]} />
    <Link to="/profile" className="inline-block text-sm font-medium text-blue-600 dark:text-blue-300">Back to my profile</Link>
    {eligible ? <AttendancePortal key={`${user.companyId}:${user.id}:${user.employeeId}`} /> : <section className={panel}><h2 className="font-semibold">Employee attendance is unavailable for this account.</h2><p className="mt-2 text-sm">An active linked employee account and HRM plan access are required. Contact your administrator.</p></section>}
    <Footer />
  </div>;
}
