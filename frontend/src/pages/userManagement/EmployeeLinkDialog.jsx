import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { getEmployees } from "@/services/hrmService";
import { updateUser } from "@/services/userService";
import { getCurrentUser } from "@/services/authService";

export default function EmployeeLinkDialog({ user, onClose, onLinked }) {
  const [query, setQuery] = useState("");
  const [rows, setRows] = useState([]);
  const [selected, setSelected] = useState(null);
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [lastQuery, setLastQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const alive = useRef(true);
  const pending = useRef(false);
  const actor = useRef(getCurrentUser());
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);
  const sameSession = () => {
    const current = getCurrentUser();
    return current?.id === actor.current?.id && current?.companyId === actor.current?.companyId;
  };
  async function search(nextPage = 1, term = query.trim()) {
    if (pending.current || !sameSession()) return;
    pending.current = true; setBusy(true); setError(""); setRows([]); setSelected(null); setConfirmed(false);
    try {
      const result = await getEmployees({ search: term, status: "ACTIVE", page: nextPage, limit: 20 });
      if (!alive.current || !sameSession()) return;
      const items = Array.isArray(result?.employees) ? result.employees : [];
      setRows(items.filter(item => item.companyId === user.companyId && item.status === "ACTIVE"));
      setPage(nextPage); setPages(Math.max(1, Number(result?.pagination?.totalPages) || 1)); setLastQuery(term);
    } catch (e) { if (alive.current) setError(e?.response?.data?.message || "Unable to load employees."); }
    finally { pending.current = false; if (alive.current) setBusy(false); }
  }
  async function save() {
    if (pending.current || !selected || !confirmed || !sameSession()) return;
    pending.current = true; setBusy(true); setError("");
    try {
      const result = await updateUser(user.id, { employeeId: selected.id, expectedEmployeeId: null });
      if (result?.id !== user.id || result?.employeeId !== selected.id) throw new Error("Link not confirmed. Refresh users.");
      if (alive.current && sameSession()) onLinked();
    } catch (e) { if (alive.current) setError(e?.response?.data?.message || e?.message || "Unable to confirm link. Refresh users before retrying."); }
    finally { pending.current = false; if (alive.current) setBusy(false); }
  }
  return <Dialog open onOpenChange={open => { if (!open && !pending.current) onClose(); }}>
    <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
      <DialogHeader><DialogTitle>Link employee</DialogTitle><DialogDescription>Connect an existing login to the correct active employee. No new user or subscription change.</DialogDescription></DialogHeader>
      <div className="space-y-3">
        <p className="text-sm break-words"><b>{user.fullName}</b> · {user.email}</p>
        <form className="flex gap-2" onSubmit={event => { event.preventDefault(); search(); }}>
          <Input aria-label="Search employees" placeholder="Employee name, ID or email" maxLength={120} value={query} onChange={event => { setQuery(event.target.value); setRows([]); setSelected(null); setConfirmed(false); }} disabled={busy}/>
          <Button type="submit" variant="outline" disabled={busy}>Search</Button>
        </form>
        <div className="max-h-56 overflow-y-auto space-y-2" role="group" aria-label="Active employees">
          {rows.map(employee => <button type="button" key={employee.id} aria-pressed={selected?.id === employee.id} disabled={busy} onClick={() => { setSelected(employee); setConfirmed(false); }} className={`w-full rounded-md border p-3 text-left text-sm break-words ${selected?.id === employee.id ? "border-blue-600 ring-1 ring-blue-600" : ""}`}><b>{employee.fullName} · {employee.employeeNo}</b><span className="block text-xs">{employee.email || "No email"}</span></button>)}
          {!rows.length && <p className="text-sm text-muted-foreground">Search for the correct employee (or search with an empty field to browse).</p>}
        </div>
        <div className="flex items-center justify-between text-sm"><Button type="button" variant="outline" disabled={busy || page <= 1 || query.trim() !== lastQuery} onClick={() => search(page - 1, lastQuery)}>Prev</Button><span>Page {page} of {pages}</span><Button type="button" variant="outline" disabled={busy || page >= pages || query.trim() !== lastQuery} onClick={() => search(page + 1, lastQuery)}>Next</Button></div>
        {selected && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={busy} onChange={event => setConfirmed(event.target.checked)}/><span>I confirm that this login belongs to {selected.fullName} ({selected.employeeNo}). The user must sign in again after linking.</span></label>}
        {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
      </div>
      <DialogFooter><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Cancel</Button><Button type="button" disabled={busy || !selected || !confirmed} onClick={save}>{busy ? "Working…" : "Link employee"}</Button></DialogFooter>
    </DialogContent>
  </Dialog>;
}
