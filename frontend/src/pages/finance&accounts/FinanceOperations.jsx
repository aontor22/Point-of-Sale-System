import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenCheck, CircleDollarSign, Landmark, Loader2, LockKeyhole, Plus, RefreshCw, Scale, WalletCards } from "lucide-react";

import ProductsHeader from "@/components/ui/ProductHeader";
import { appToast } from "@/components/ui/AppToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useCurrency } from "@/context/CurrencyContext";
import {
  addCashMovement,
  closeCashSession,
  createCashRegister,
  createJournalEntry,
  getCashRegisters,
  getCashSessions,
  getDailyClosings,
  getFinanceOperationsOptions,
  getBankTransactions,
  getJournalEntries,
  openCashSession,
  postJournalEntry,
  previewDailyClosing,
  voidJournalEntry,
} from "@/services/financeOperationsService";
import FinancePageShell from "./FinancePageShell";

const today = () => {
  const date = new Date();
  const offset = date.getTimezoneOffset();
  return new Date(date.getTime() - offset * 60_000).toISOString().slice(0, 10);
};

const statusBadge = (status) => {
  const normalized = String(status || "").toUpperCase();
  const tone = normalized === "OPEN" || normalized === "POSTED"
    ? "bg-emerald-100 text-emerald-700"
    : normalized === "DRAFT"
      ? "bg-amber-100 text-amber-700"
      : "bg-slate-100 text-slate-700";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{normalized || "-"}</span>;
};

const emptyLine = () => ({ accountId: "", accountType: "OTHER", accountCode: "", accountName: "", bankAccountId: "", cashSessionId: "", debit: "", credit: "", memo: "" });

export default function FinanceOperations() {
  const { formatMoney } = useCurrency();
  const [tab, setTab] = useState("cash");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [options, setOptions] = useState({ cashRegisters: [], openSessions: [], bankAccounts: [], stores: [], chartAccounts: [] });
  const [registers, setRegisters] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [bankTransactions, setBankTransactions] = useState([]);
  const [journals, setJournals] = useState([]);
  const [closings, setClosings] = useState([]);
  const [preview, setPreview] = useState(null);

  const [registerForm, setRegisterForm] = useState({ name: "", code: "", storeId: "none", openingFloat: "0" });
  const [openForm, setOpenForm] = useState({ cashRegisterId: "", businessDate: today(), openingCash: "0", note: "" });
  const [movementForm, setMovementForm] = useState({ cashSessionId: "", type: "CASH_IN", amount: "", impactSign: "positive", note: "" });
  const [closeForm, setCloseForm] = useState({ cashSessionId: "", countedCash: "", note: "" });
  const [journalForm, setJournalForm] = useState({ entryNo: "", entryDate: today(), description: "", lines: [emptyLine(), emptyLine()] });

  const openSessions = useMemo(() => sessions.filter((item) => item.status === "OPEN"), [sessions]);
  const availableRegisters = useMemo(
    () => registers.filter((item) => item.status && !item.sessions?.length),
    [registers]
  );

  const loadAll = useCallback(async () => {
    try {
      setLoading(true);
      const [ops, registerData, sessionData, bankData, journalData, closingData] = await Promise.all([
        getFinanceOperationsOptions(),
        getCashRegisters({ limit: 100 }),
        getCashSessions({ limit: 100 }),
        getBankTransactions({ limit: 100 }),
        getJournalEntries({ limit: 100 }),
        getDailyClosings({ limit: 100 }),
      ]);
      setOptions(ops || {});
      setRegisters(registerData.cashRegisters || []);
      setSessions(sessionData.cashSessions || []);
      setBankTransactions(bankData.bankTransactions || []);
      setJournals(journalData.journalEntries || []);
      setClosings(closingData.dailyClosings || []);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to load finance operations");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  const execute = async (work, success) => {
    try {
      setSaving(true);
      await work();
      appToast.success(success);
      setPreview(null);
      await loadAll();
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Operation failed");
    } finally {
      setSaving(false);
    }
  };

  const handleCreateRegister = () => {
    const name = registerForm.name.trim();
    const code = registerForm.code.trim().toUpperCase();
    const openingFloat = Number(registerForm.openingFloat || 0);

    if (!name || !code) {
      appToast.error("Enter a register name and unique code");
      return;
    }
    if (!Number.isFinite(openingFloat) || openingFloat < 0) {
      appToast.error("Opening float must be a valid non-negative amount");
      return;
    }

    return execute(async () => {
      await createCashRegister({
        ...registerForm,
        name,
        code,
        storeId: registerForm.storeId === "none" ? null : registerForm.storeId,
        openingFloat,
      });
      setRegisterForm({ name: "", code: "", storeId: "none", openingFloat: "0" });
    }, "Cash register created");
  };

  const handleOpenSession = () => {
    if (!openForm.cashRegisterId) {
      const message = availableRegisters.length
        ? "Select an available cash register"
        : registers.length
          ? "No register is available. Close its current session or create another register"
          : "Create a cash register before opening a session";
      appToast.error(message);
      return;
    }
    if (!openForm.businessDate) {
      appToast.error("Select a business date");
      return;
    }

    const openingCash = Number(openForm.openingCash || 0);
    if (!Number.isFinite(openingCash) || openingCash < 0) {
      appToast.error("Opening cash must be a valid non-negative amount");
      return;
    }

    return execute(async () => {
      await openCashSession({ ...openForm, openingCash, note: openForm.note.trim() });
      setOpenForm({ cashRegisterId: "", businessDate: today(), openingCash: "0", note: "" });
    }, "Cash session opened");
  };

  const handleMovement = () => {
    if (!movementForm.cashSessionId) {
      appToast.error(openSessions.length ? "Select an open cash session" : "Open a cash session before recording movement");
      return;
    }

    const amount = Number(movementForm.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      appToast.error("Movement amount must be greater than zero");
      return;
    }

    return execute(async () => {
      await addCashMovement(movementForm.cashSessionId, {
        type: movementForm.type,
        amount,
        impact: movementForm.type === "ADJUSTMENT" ? (movementForm.impactSign === "negative" ? -amount : amount) : undefined,
        note: movementForm.note.trim(),
      });
      setMovementForm({ cashSessionId: "", type: "CASH_IN", amount: "", impactSign: "positive", note: "" });
    }, "Cash movement recorded");
  };

  const handlePreview = async () => {
    try {
      if (!closeForm.cashSessionId) {
        appToast.error(openSessions.length ? "Select an open cash session" : "There is no open cash session to preview");
        return;
      }
      setSaving(true);
      const data = await previewDailyClosing(closeForm.cashSessionId);
      setPreview(data);
      if (closeForm.countedCash === "") setCloseForm((current) => ({ ...current, countedCash: String(data.summary?.expectedCash ?? 0) }));
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to preview closing");
    } finally { setSaving(false); }
  };

  const handleClose = () => {
    if (!closeForm.cashSessionId) {
      appToast.error(openSessions.length ? "Select an open cash session" : "There is no open cash session to close");
      return;
    }
    if (closeForm.countedCash === "") {
      appToast.error("Enter the counted cash amount");
      return;
    }

    const countedCash = Number(closeForm.countedCash);
    if (!Number.isFinite(countedCash) || countedCash < 0) {
      appToast.error("Counted cash must be a valid non-negative amount");
      return;
    }

    const session = openSessions.find((item) => item.id === closeForm.cashSessionId);
    const registerName = session?.cashRegister?.name || "this register";
    if (!window.confirm(`Close and reconcile ${registerName} with ${formatMoney(countedCash)} counted cash?`)) return;

    return execute(async () => {
      await closeCashSession(closeForm.cashSessionId, { countedCash, note: closeForm.note.trim() });
      setCloseForm({ cashSessionId: "", countedCash: "", note: "" });
    }, "Daily closing completed");
  };

  const updateJournalLine = (index, key, value) => {
    setJournalForm((current) => ({
      ...current,
      lines: current.lines.map((line, lineIndex) => lineIndex === index ? { ...line, [key]: value } : line),
    }));
  };

  const journalTotals = useMemo(() => journalForm.lines.reduce((totals, line) => ({
    debit: totals.debit + Number(line.debit || 0),
    credit: totals.credit + Number(line.credit || 0),
  }), { debit: 0, credit: 0 }), [journalForm.lines]);

  const handleCreateJournal = () => {
    if (!journalForm.description.trim()) {
      appToast.error("Enter a journal description");
      return;
    }
    if (!journalForm.entryDate) {
      appToast.error("Select a journal entry date");
      return;
    }

    for (let index = 0; index < journalForm.lines.length; index += 1) {
      const line = journalForm.lines[index];
      const debit = Number(line.debit || 0);
      const credit = Number(line.credit || 0);
      if (!line.accountId) {
        appToast.error(`Select a chart account on journal line ${index + 1}`);
        return;
      }
      if (!Number.isFinite(debit) || !Number.isFinite(credit) || !((debit > 0 && credit === 0) || (credit > 0 && debit === 0))) {
        appToast.error(`Journal line ${index + 1} must contain either a debit or a credit amount`);
        return;
      }
      if (line.accountType === "BANK" && !line.bankAccountId) {
        appToast.error(`Select a bank account on journal line ${index + 1}`);
        return;
      }
      if (line.accountType === "CASH" && !line.cashSessionId) {
        appToast.error(`Select an open cash session on journal line ${index + 1}`);
        return;
      }
    }

    if (journalTotals.debit <= 0 || Math.abs(journalTotals.debit - journalTotals.credit) > 0.001) {
      appToast.error("Journal entry must be balanced: total debit must equal total credit");
      return;
    }

    return execute(async () => {
      await createJournalEntry({
        ...journalForm,
        description: journalForm.description.trim(),
        lines: journalForm.lines.map((line) => ({
          ...line,
          bankAccountId: line.accountType === "BANK" ? line.bankAccountId : null,
          cashSessionId: line.accountType === "CASH" ? line.cashSessionId : null,
          debit: Number(line.debit || 0),
          credit: Number(line.credit || 0),
        })),
      });
      setJournalForm({ entryNo: "", entryDate: today(), description: "", lines: [emptyLine(), emptyLine()] });
    }, "Draft journal entry created");
  };

  if (loading) {
    return <div className="flex min-h-[70vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;
  }

  return (
    <FinancePageShell contentClassName="space-y-5">
        <div className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1">
            <ProductsHeader
              title="Finance Operations"
              breadcrumbs={[{ label: "Dashboard" }, { label: "Finance Operations", active: true }]}
            />
            <p className="text-sm text-slate-500 dark:text-slate-400">Cash register, double-entry journal, bank control and immutable daily closing.</p>
          </div>
          <Button variant="outline" onClick={loadAll}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button>
        </div>

        <div className="flex flex-wrap gap-2 rounded-xl border bg-white p-2 dark:border-slate-800 dark:bg-slate-900">
          {[
            ["cash", "Cash Register", WalletCards],
            ["bank", "Bank Activity", Landmark],
            ["journal", "Journal Entries", BookOpenCheck],
            ["closing", "Daily Closings", LockKeyhole],
          ].map(([key, label, Icon]) => (
            <Button key={key} variant={tab === key ? "default" : "ghost"} onClick={() => setTab(key)}>
              {React.createElement(Icon, { className: "mr-2 h-4 w-4" })}{label}
            </Button>
          ))}
        </div>

        {tab === "cash" && (
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <section className="min-w-0 space-y-4 rounded-2xl border bg-white p-3 shadow-sm sm:p-5">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Landmark className="h-5 w-5" />Register Setup</h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div><Label>Name</Label><Input value={registerForm.name} onChange={(e) => setRegisterForm({ ...registerForm, name: e.target.value })} /></div>
                <div><Label>Code</Label><Input value={registerForm.code} onChange={(e) => setRegisterForm({ ...registerForm, code: e.target.value.toUpperCase() })} /></div>
                <div><Label>Store</Label><Select value={registerForm.storeId} onValueChange={(value) => setRegisterForm({ ...registerForm, storeId: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Company-wide</SelectItem>{(options.stores || []).map((store) => <SelectItem key={store.id} value={store.id}>{store.name}</SelectItem>)}</SelectContent></Select></div>
                <div><Label>Default Opening Float</Label><Input type="number" min="0" step="0.01" value={registerForm.openingFloat} onChange={(e) => setRegisterForm({ ...registerForm, openingFloat: e.target.value })} /></div>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled={saving} onClick={handleCreateRegister}><Plus className="mr-2 h-4 w-4" />Create Register</Button>
                <p className="text-xs text-slate-500">Register name and a unique code are required.</p>
              </div>
              <div className="overflow-auto rounded-xl border">
                <Table><TableHeader><TableRow><TableHead>Register</TableHead><TableHead>Store</TableHead><TableHead>Float</TableHead><TableHead>Status</TableHead></TableRow></TableHeader><TableBody>
                  {registers.length === 0 ? <TableRow><TableCell colSpan={4} className="h-24 text-center text-slate-500">No cash registers yet. Create the first register above.</TableCell></TableRow> : registers.map((item) => <TableRow key={item.id}><TableCell><div className="font-medium">{item.name}</div><div className="text-xs text-slate-500">{item.code}</div></TableCell><TableCell>{item.store?.name || "Company-wide"}</TableCell><TableCell>{formatMoney(item.openingFloat)}</TableCell><TableCell>{item.sessions?.length ? statusBadge("OPEN") : statusBadge(item.status ? "ACTIVE" : "INACTIVE")}</TableCell></TableRow>)}
                </TableBody></Table>
              </div>
            </section>

            <section className="min-w-0 space-y-4 rounded-2xl border bg-white p-3 shadow-sm sm:p-5">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><CircleDollarSign className="h-5 w-5" />Open Session</h2>
              <Select value={openForm.cashRegisterId} onValueChange={(value) => {
                const register = registers.find((item) => item.id === value);
                setOpenForm({ ...openForm, cashRegisterId: value, openingCash: String(register?.openingFloat || 0) });
              }}><SelectTrigger><SelectValue placeholder="Select available register" /></SelectTrigger><SelectContent>{availableRegisters.length ? availableRegisters.map((item) => <SelectItem key={item.id} value={item.id}>{item.name} ({item.code})</SelectItem>) : <SelectItem value="no-available-register" disabled>No available register</SelectItem>}</SelectContent></Select>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2"><div><Label>Business Date</Label><Input type="date" value={openForm.businessDate} onChange={(e) => setOpenForm({ ...openForm, businessDate: e.target.value })} /></div><div><Label>Opening Cash</Label><Input type="number" min="0" step="0.01" value={openForm.openingCash} onChange={(e) => setOpenForm({ ...openForm, openingCash: e.target.value })} /></div></div>
              <Input placeholder="Opening note" value={openForm.note} onChange={(e) => setOpenForm({ ...openForm, note: e.target.value })} />
              <div className="flex flex-wrap items-center gap-3">
                <Button disabled={saving} onClick={handleOpenSession}>Open Cash Session</Button>
                {!availableRegisters.length && <p className="text-xs text-amber-600">Create a register, or close an existing open session, to continue.</p>}
              </div>

              <div className="border-t pt-4"><h3 className="mb-3 font-semibold">Cash In / Cash Out</h3>
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <Select value={movementForm.cashSessionId} onValueChange={(value) => setMovementForm({ ...movementForm, cashSessionId: value })}><SelectTrigger><SelectValue placeholder="Open session" /></SelectTrigger><SelectContent>{openSessions.length ? openSessions.map((item) => <SelectItem key={item.id} value={item.id}>{item.cashRegister?.name}</SelectItem>) : <SelectItem value="no-open-session" disabled>No open cash session</SelectItem>}</SelectContent></Select>
                  <Select value={movementForm.type} onValueChange={(value) => setMovementForm({ ...movementForm, type: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="CASH_IN">Cash In</SelectItem><SelectItem value="CASH_OUT">Cash Out</SelectItem><SelectItem value="ADJUSTMENT">Adjustment</SelectItem></SelectContent></Select>
                  <Input type="number" min="0" step="0.01" placeholder="Amount" value={movementForm.amount} onChange={(e) => setMovementForm({ ...movementForm, amount: e.target.value })} />
                  {movementForm.type === "ADJUSTMENT" ? <Select value={movementForm.impactSign} onValueChange={(value) => setMovementForm({ ...movementForm, impactSign: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="positive">Increase cash</SelectItem><SelectItem value="negative">Decrease cash</SelectItem></SelectContent></Select> : <Input placeholder="Note" value={movementForm.note} onChange={(e) => setMovementForm({ ...movementForm, note: e.target.value })} />}
                </div>
                {movementForm.type === "ADJUSTMENT" && <Input className="mt-3" placeholder="Adjustment reason" value={movementForm.note} onChange={(e) => setMovementForm({ ...movementForm, note: e.target.value })} />}
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <Button variant="outline" disabled={saving} onClick={handleMovement}>Record Movement</Button>
                  {!openSessions.length && <p className="text-xs text-amber-600">Open a cash session before recording cash movement.</p>}
                </div>
              </div>
            </section>

            <section className="min-w-0 space-y-4 rounded-2xl border bg-white p-3 shadow-sm sm:p-5 xl:col-span-2">
              <h2 className="flex items-center gap-2 text-lg font-semibold"><Scale className="h-5 w-5" />Close & Reconcile</h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
                <Select value={closeForm.cashSessionId} onValueChange={(value) => { setCloseForm({ cashSessionId: value, countedCash: "", note: "" }); setPreview(null); }}><SelectTrigger><SelectValue placeholder="Select open session" /></SelectTrigger><SelectContent>{openSessions.length ? openSessions.map((item) => <SelectItem key={item.id} value={item.id}>{item.cashRegister?.name} — {new Date(item.openedAt).toLocaleString()}</SelectItem>) : <SelectItem value="no-session-to-close" disabled>No open cash session</SelectItem>}</SelectContent></Select>
                <Input type="number" min="0" step="0.01" placeholder="Counted cash" value={closeForm.countedCash} onChange={(e) => setCloseForm({ ...closeForm, countedCash: e.target.value })} />
                <Input placeholder="Closing note" value={closeForm.note} onChange={(e) => setCloseForm({ ...closeForm, note: e.target.value })} />
                <div className="flex gap-2"><Button variant="outline" disabled={saving} onClick={handlePreview}>Preview</Button><Button disabled={saving} onClick={handleClose}>Close</Button></div>
              </div>
              {preview?.summary && <div className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3 lg:grid-cols-6">{[
                ["Opening", preview.summary.openingCash], ["Cash sales/in", preview.summary.cashSales + preview.summary.cashIncome + preview.summary.manualCashIn], ["Refunds/out", preview.summary.cashRefunds + preview.summary.cashExpenses + preview.summary.manualCashOut], ["Expected", preview.summary.expectedCash], ["Counted", Number(closeForm.countedCash || 0)], ["Variance", Number(closeForm.countedCash || 0) - preview.summary.expectedCash],
              ].map(([label, value]) => <div key={label}><div className="text-xs text-slate-500">{label}</div><div className="mt-1 font-semibold">{formatMoney(value)}</div></div>)}</div>}
            </section>
          </div>
        )}

        {tab === "bank" && (
          <section className="rounded-2xl border bg-white p-5 shadow-sm">
            <div className="mb-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Recorded movements</div><div className="mt-1 text-xl font-bold">{bankTransactions.length}</div></div>
              <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Total inflow</div><div className="mt-1 text-xl font-bold text-emerald-600">{formatMoney(bankTransactions.reduce((sum, row) => sum + Math.max(Number(row.impact || 0), 0), 0))}</div></div>
              <div className="rounded-xl bg-slate-50 p-4"><div className="text-xs text-slate-500">Total outflow</div><div className="mt-1 text-xl font-bold text-red-600">{formatMoney(bankTransactions.reduce((sum, row) => sum + Math.abs(Math.min(Number(row.impact || 0), 0)), 0))}</div></div>
            </div>
            <div className="overflow-auto"><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Bank Account</TableHead><TableHead>Type</TableHead><TableHead>Reference</TableHead><TableHead>Impact</TableHead><TableHead>Balance After</TableHead></TableRow></TableHeader><TableBody>{bankTransactions.map((item) => <TableRow key={item.id}><TableCell>{new Date(item.transactionAt).toLocaleString()}</TableCell><TableCell><div className="font-medium">{item.bankAccount?.accountName}</div><div className="text-xs text-slate-500">{item.bankAccount?.bankName} · {item.bankAccount?.accountNo}</div></TableCell><TableCell>{String(item.type || "").replaceAll("_", " ")}</TableCell><TableCell>{item.sourceType || "-"}{item.note ? <div className="text-xs text-slate-500">{item.note}</div> : null}</TableCell><TableCell className={Number(item.impact) >= 0 ? "font-semibold text-emerald-600" : "font-semibold text-red-600"}>{Number(item.impact) >= 0 ? "+" : ""}{formatMoney(item.impact)}</TableCell><TableCell>{formatMoney(item.balanceAfter)}</TableCell></TableRow>)}</TableBody></Table></div>
          </section>
        )}

        {tab === "journal" && (
          <div className="space-y-5">
            <section className="min-w-0 space-y-4 rounded-2xl border bg-white p-3 shadow-sm sm:p-5">
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3"><div><Label>Entry No</Label><Input placeholder="Auto if blank" value={journalForm.entryNo} onChange={(e) => setJournalForm({ ...journalForm, entryNo: e.target.value })} /></div><div><Label>Entry Date</Label><Input type="date" value={journalForm.entryDate} onChange={(e) => setJournalForm({ ...journalForm, entryDate: e.target.value })} /></div><div><Label>Description</Label><Input value={journalForm.description} onChange={(e) => setJournalForm({ ...journalForm, description: e.target.value })} /></div></div>
              <div className="overflow-auto rounded-xl border"><Table><TableHeader><TableRow><TableHead>Type</TableHead><TableHead>Code</TableHead><TableHead>Account</TableHead><TableHead>Physical Account</TableHead><TableHead>Debit</TableHead><TableHead>Credit</TableHead></TableRow></TableHeader><TableBody>{journalForm.lines.map((line, index) => <TableRow key={index}>
                <TableCell>{line.accountType}</TableCell>
                <TableCell className="font-mono">{line.accountCode || "-"}</TableCell>
                <TableCell><Select value={line.accountId} onValueChange={(value) => { const account = (options.chartAccounts || []).find((item) => item.id === value); if (!account) return; setJournalForm((current) => ({ ...current, lines: current.lines.map((item, lineIndex) => lineIndex === index ? { ...item, accountId: account.id, accountType: account.accountType, accountCode: account.code, accountName: account.name, bankAccountId: account.accountType === "BANK" ? item.bankAccountId : "", cashSessionId: account.accountType === "CASH" ? item.cashSessionId : "" } : item) })); }}><SelectTrigger className="min-w-56"><SelectValue placeholder="Select chart account" /></SelectTrigger><SelectContent>{(options.chartAccounts || []).filter((account) => account.allowManual).map((account) => <SelectItem key={account.id} value={account.id}>{account.code} — {account.name}</SelectItem>)}</SelectContent></Select></TableCell>
                <TableCell>{line.accountType === "BANK" ? <Select value={line.bankAccountId} onValueChange={(value) => updateJournalLine(index, "bankAccountId", value)}><SelectTrigger className="min-w-44"><SelectValue placeholder="Bank account" /></SelectTrigger><SelectContent>{(options.bankAccounts || []).map((account) => <SelectItem key={account.id} value={account.id}>{account.accountName}</SelectItem>)}</SelectContent></Select> : line.accountType === "CASH" ? <Select value={line.cashSessionId} onValueChange={(value) => updateJournalLine(index, "cashSessionId", value)}><SelectTrigger className="min-w-44"><SelectValue placeholder="Cash session" /></SelectTrigger><SelectContent>{openSessions.map((session) => <SelectItem key={session.id} value={session.id}>{session.cashRegister?.name}</SelectItem>)}</SelectContent></Select> : <span className="text-xs text-slate-400">Ledger only</span>}</TableCell>
                <TableCell><Input className="min-w-28" type="number" min="0" step="0.01" value={line.debit} onChange={(e) => updateJournalLine(index, "debit", e.target.value)} /></TableCell>
                <TableCell><Input className="min-w-28" type="number" min="0" step="0.01" value={line.credit} onChange={(e) => updateJournalLine(index, "credit", e.target.value)} /></TableCell>
              </TableRow>)}</TableBody></Table></div>
              <div className="flex flex-wrap items-center justify-between gap-3"><Button variant="outline" disabled={saving} onClick={() => setJournalForm((current) => ({ ...current, lines: [...current.lines, emptyLine()] }))}><Plus className="mr-2 h-4 w-4" />Add Line</Button><div className={`font-semibold ${Math.abs(journalTotals.debit - journalTotals.credit) < 0.001 && journalTotals.debit > 0 ? "text-emerald-600" : "text-red-600"}`}>Debit {formatMoney(journalTotals.debit)} · Credit {formatMoney(journalTotals.credit)}</div><Button disabled={saving} onClick={handleCreateJournal}>Save Draft</Button></div>
            </section>
            <section className="rounded-2xl border bg-white p-5 shadow-sm"><div className="overflow-auto"><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Entry</TableHead><TableHead>Description</TableHead><TableHead>Total</TableHead><TableHead>Status</TableHead><TableHead>Action</TableHead></TableRow></TableHeader><TableBody>{journals.map((entry) => <TableRow key={entry.id}><TableCell>{new Date(entry.entryDate).toLocaleDateString()}</TableCell><TableCell className="font-medium">{entry.entryNo}</TableCell><TableCell>{entry.description}</TableCell><TableCell>{formatMoney(entry.totalDebit)}</TableCell><TableCell>{statusBadge(entry.status)}</TableCell><TableCell><div className="flex gap-2">{entry.status === "DRAFT" && <Button size="sm" disabled={saving} onClick={() => execute(() => postJournalEntry(entry.id), "Journal posted")}>Post</Button>}{entry.status === "POSTED" && <Button size="sm" variant="destructive" disabled={saving} onClick={() => execute(() => voidJournalEntry(entry.id, `Void ${entry.entryNo}`), "Journal reversed and voided")}>Void</Button>}</div></TableCell></TableRow>)}</TableBody></Table></div></section>
          </div>
        )}

        {tab === "closing" && <section className="rounded-2xl border bg-white p-5 shadow-sm"><div className="overflow-auto"><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Register</TableHead><TableHead>Sales</TableHead><TableHead>Expected</TableHead><TableHead>Counted</TableHead><TableHead>Variance</TableHead><TableHead>Closed</TableHead></TableRow></TableHeader><TableBody>{closings.map((item) => <TableRow key={item.id}><TableCell>{new Date(item.businessDate).toLocaleDateString()}</TableCell><TableCell>{item.cashRegister?.name}</TableCell><TableCell>{formatMoney(item.totalSales)}</TableCell><TableCell>{formatMoney(item.expectedCash)}</TableCell><TableCell>{formatMoney(item.countedCash)}</TableCell><TableCell className={Number(item.variance) === 0 ? "text-emerald-600" : "text-red-600"}>{formatMoney(item.variance)}</TableCell><TableCell>{new Date(item.closedAt).toLocaleString()}</TableCell></TableRow>)}</TableBody></Table></div></section>}
    </FinancePageShell>
  );
}
