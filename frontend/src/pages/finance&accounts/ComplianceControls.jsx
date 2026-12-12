import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Landmark, Loader2, Plus, RefreshCw, Scale, ShieldCheck } from "lucide-react";

import { appToast } from "@/components/ui/AppToast";
import Button from "./FinanceGrantedButton";
import { useAdvancedFinanceAccess } from "./advancedFinanceAccess";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  autoMatchBankReconciliation,
  completeBankReconciliation,
  createBankReconciliation,
  createTaxAdjustment,
  createTaxCode,
  getBankReconciliations,
  getReconciliationMatchOptions,
  getTaxCodes,
  getTaxSummary,
  matchBankStatementLine,
  syncTaxAccounting,
  updateTaxCode,
} from "@/services/accountingService";
import { getReconciliationBankOptions } from "@/services/financeService";


const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const monthStart = () => `${today().slice(0, 7)}-01`;
const statusBadge = (status) => {
  const value = String(status || "").toUpperCase();
  const tone = value === "COMPLETED" || value === "MATCHED" ? "bg-emerald-100 text-emerald-700" : value === "IGNORED" ? "bg-slate-100 text-slate-700" : "bg-amber-100 text-amber-700";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{value}</span>;
};
const parseStatementLines = (text) => String(text || "").split(/\r?\n/).map((row) => row.trim()).filter(Boolean).map((row, index) => {
  const [transactionDate, amount, reference = "", ...description] = row.split(",");
  if (!transactionDate || !Number(amount)) throw new Error(`Statement line ${index + 1} must be: YYYY-MM-DD,amount,reference,description`);
  return { transactionDate: transactionDate.trim(), amount: Number(amount), reference: reference.trim(), description: description.join(",").trim() };
});

export function TaxControls({ accounts, periods, taxChoices, formatMoney }) {
  const { can, verify, read } = useAdvancedFinanceAccess();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [taxCodes, setTaxCodes] = useState([]);
  const [summary, setSummary] = useState({ items: [], summary: {} });
  const [filters, setFilters] = useState({ startDate: monthStart(), endDate: today() });
  const [taxForm, setTaxForm] = useState({ code: "", name: "", type: "OUTPUT_VAT", rate: "0", inclusive: false, accountId: "" });
  const [adjustment, setAdjustment] = useState({ taxCodeId: "", offsetAccountId: "", direction: "INCREASE", amount: "", taxDate: today(), description: "" });
  const [periodId, setPeriodId] = useState("");

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const [codes, totals] = await Promise.all([read("finance.tax-codes.view", getTaxCodes, {}), read("finance.tax-summary.view", () => getTaxSummary(filters), null)]);
      verify(["finance.tax-codes.view", "finance.tax-summary.view"]);
      setTaxCodes(codes.taxCodes || []);
      setSummary(totals);
    } catch (error) { setLoadError(true); appToast.error(error?.response?.data?.message || "Failed to load tax controls"); }
    finally { setLoading(false); }
  }, [filters, read, verify]);
  useEffect(() => { load(); }, [load]);

  const run = async (grant, work, message) => {
    try { verify(grant); setSaving(true); await work(); verify(grant); appToast.success(message); await load(); }
    catch (error) { appToast.error(error?.response?.data?.message || error.message || "Tax operation failed"); }
    finally { setSaving(false); }
  };

  if (loading) return <div className="flex min-h-64 items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if (loadError) return <div role="alert">Unable to load finance controls. <Button onClick={load}>Retry</Button></div>;
  const totals = summary?.summary || {};
  return <div className="space-y-5">
    {can("finance.tax-summary.view") && <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">
      {[ ["Expected Output VAT", totals.expectedOutputVat], ["Posted Output VAT", totals.postedOutputVat], ["Input VAT", totals.inputVat], ["Withholding", totals.withholding], ["Net VAT Payable", totals.netVatPayable] ].map(([label, value]) => <div key={label} className="rounded-xl border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">{label}</p><p className="mt-1 text-xl font-bold">{formatMoney(value || 0)}</p></div>)}
    </div>}
    <section className="rounded-2xl border bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-end gap-3"><div><Label>From</Label><Input type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} /></div><div><Label>To</Label><Input type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} /></div><Button variant="outline" onClick={load}><RefreshCw className="mr-2 h-4 w-4" />Refresh Summary</Button><div className="min-w-56"><Label>Open Fiscal Period</Label><Select value={periodId} onValueChange={setPeriodId}><SelectTrigger><SelectValue placeholder="Select period" /></SelectTrigger><SelectContent>{periods.filter((p) => p.status === "OPEN").map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent></Select></div><Button grant="finance.tax-accounting.sync" can={can} disabled={!periodId || saving} onClick={() => run("finance.tax-accounting.sync", () => syncTaxAccounting(periodId), "Output VAT synchronized")}><Scale className="mr-2 h-4 w-4" />Sync VAT</Button></div>
    </section>
    <div className="grid gap-5 xl:grid-cols-2">
      {can("finance.tax-codes.create") && <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="font-semibold">Create Tax Code</h2><div className="grid grid-cols-2 gap-3"><div><Label>Code</Label><Input value={taxForm.code} onChange={(e) => setTaxForm({ ...taxForm, code: e.target.value })} /></div><div><Label>Name</Label><Input value={taxForm.name} onChange={(e) => setTaxForm({ ...taxForm, name: e.target.value })} /></div></div><div className="grid grid-cols-2 gap-3"><div><Label>Type</Label><Select value={taxForm.type} onValueChange={(value) => setTaxForm({ ...taxForm, type: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["OUTPUT_VAT", "INPUT_VAT", "WITHHOLDING", "OTHER"].map((value) => <SelectItem key={value} value={value}>{value}</SelectItem>)}</SelectContent></Select></div><div><Label>Rate (%)</Label><Input type="number" min="0" max="100" step="0.01" value={taxForm.rate} onChange={(e) => setTaxForm({ ...taxForm, rate: e.target.value })} /></div></div><div><Label>Ledger Account</Label><Select value={taxForm.accountId} onValueChange={(value) => setTaxForm({ ...taxForm, accountId: value })}><SelectTrigger><SelectValue placeholder="Select account" /></SelectTrigger><SelectContent>{accounts.filter((a) => a.active).map((a) => <SelectItem key={a.id} value={a.id}>{a.code} — {a.name}</SelectItem>)}</SelectContent></Select></div><Button grant="finance.tax-codes.create" can={can} className="w-full" disabled={saving || !taxForm.accountId} onClick={() => run("finance.tax-codes.create", async () => { await createTaxCode({ ...taxForm, rate: Number(taxForm.rate) }); setTaxForm({ code: "", name: "", type: "OUTPUT_VAT", rate: "0", inclusive: false, accountId: "" }); }, "Tax code created")}><Plus className="mr-2 h-4 w-4" />Add Tax Code</Button></section>}
      {can("finance.tax-adjustments.create") && <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="font-semibold">Post Tax Adjustment</h2><div><Label>Tax Code</Label><Select value={adjustment.taxCodeId} onValueChange={(value) => setAdjustment({ ...adjustment, taxCodeId: value })}><SelectTrigger><SelectValue placeholder="Select tax code" /></SelectTrigger><SelectContent>{(can("finance.tax-codes.view") ? taxCodes : taxChoices).filter((c) => c.active).map((c) => <SelectItem key={c.id} value={c.id}>{c.code} — {c.name}</SelectItem>)}</SelectContent></Select></div><div><Label>Offset Account</Label><Select value={adjustment.offsetAccountId} onValueChange={(value) => setAdjustment({ ...adjustment, offsetAccountId: value })}><SelectTrigger><SelectValue placeholder="Select offset account" /></SelectTrigger><SelectContent>{accounts.filter((a) => a.active).map((a) => <SelectItem key={a.id} value={a.id}>{a.code} — {a.name}</SelectItem>)}</SelectContent></Select></div><div className="grid grid-cols-3 gap-3"><div><Label>Direction</Label><Select value={adjustment.direction} onValueChange={(value) => setAdjustment({ ...adjustment, direction: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="INCREASE">INCREASE</SelectItem><SelectItem value="DECREASE">DECREASE</SelectItem></SelectContent></Select></div><div><Label>Amount</Label><Input type="number" min="0" value={adjustment.amount} onChange={(e) => setAdjustment({ ...adjustment, amount: e.target.value })} /></div><div><Label>Date</Label><Input type="date" value={adjustment.taxDate} onChange={(e) => setAdjustment({ ...adjustment, taxDate: e.target.value })} /></div></div><div><Label>Description</Label><Input value={adjustment.description} onChange={(e) => setAdjustment({ ...adjustment, description: e.target.value })} /></div><Button grant="finance.tax-adjustments.create" can={can} className="w-full" disabled={saving || !adjustment.taxCodeId || !adjustment.offsetAccountId || !adjustment.amount} onClick={() => run("finance.tax-adjustments.create", async () => { await createTaxAdjustment({ ...adjustment, amount: Number(adjustment.amount) }); setAdjustment({ taxCodeId: "", offsetAccountId: "", direction: "INCREASE", amount: "", taxDate: today(), description: "" }); }, "Tax adjustment posted")}><ShieldCheck className="mr-2 h-4 w-4" />Post Adjustment</Button></section>}
    </div>
    <section className="overflow-hidden rounded-2xl border bg-white shadow-sm"><Table><TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Name</TableHead><TableHead>Type</TableHead><TableHead>Rate</TableHead><TableHead>Account</TableHead><TableHead className="text-right">Balance</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader><TableBody>{(can("finance.tax-summary.view") ? summary?.items || [] : taxCodes).map((item) => <TableRow key={item.id}><TableCell className="font-mono font-semibold">{item.code}</TableCell><TableCell>{item.name}</TableCell><TableCell>{item.type}</TableCell><TableCell>{Number(item.rate || 0)}%</TableCell><TableCell>{item.account?.code} — {item.account?.name}</TableCell><TableCell className="text-right">{can("finance.tax-summary.view") ? formatMoney(item.amount || 0) : "—"}</TableCell><TableCell className="text-right"><Button grant="finance.tax-codes.update" can={can} size="sm" variant="outline" disabled={saving} onClick={() => run("finance.tax-codes.update", () => updateTaxCode(item.id, { active: !item.active }), item.active ? "Tax code deactivated" : "Tax code activated")}>{item.active ? "Deactivate" : "Activate"}</Button></TableCell></TableRow>)}</TableBody></Table></section>
  </div>;
}

export function BankReconciliationControls({ formatMoney }) {
  const { can, verify, read } = useAdvancedFinanceAccess();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [bankAccounts, setBankAccounts] = useState([]);
  const [matchOptions, setMatchOptions] = useState({});
  const [reconciliations, setReconciliations] = useState([]);
  const [form, setForm] = useState({ bankAccountId: "", statementStartDate: monthStart(), statementEndDate: today(), statementOpeningBalance: "0", statementClosingBalance: "0", note: "", linesText: "" });
  const [manualMatches, setManualMatches] = useState({});

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const [banks, recons] = await Promise.all([read("finance.bank-reconciliations.create", getReconciliationBankOptions, {}), read("finance.bank-reconciliations.view", () => getBankReconciliations({ limit: 100 }), {})]);
      verify("finance.bank-reconciliations.view");
      setBankAccounts(banks.bankAccounts || []); setReconciliations(recons.reconciliations || []); setMatchOptions({}); setManualMatches({});
    } catch (error) { setLoadError(true); appToast.error(error?.response?.data?.message || "Failed to load bank reconciliation"); }
    finally { setLoading(false); }
  }, [read, verify]);
  useEffect(() => { load(); }, [load]);
  const run = async (grant, work, message) => { try { verify(grant); setSaving(true); await work(); verify(grant); appToast.success(message); await load(); } catch (error) { appToast.error(error?.response?.data?.message || error.message || "Bank reconciliation failed"); } finally { setSaving(false); } };
  const loadMatches = async (reconId, lineId) => {
    try {
      verify("finance.bank-reconciliations.view");
      verify("finance.bank-reconciliations.match");
      const result = await getReconciliationMatchOptions(reconId, lineId);
      verify("finance.bank-reconciliations.view");
      verify("finance.bank-reconciliations.match");
      setMatchOptions(current => ({ ...current, [lineId]: result.transactions || [] }));
    } catch (error) { appToast.error(error?.response?.data?.message || error.message || "Unable to load matching choices"); }
  };
  if (loading) return <div className="flex min-h-64 items-center justify-center"><Loader2 className="h-7 w-7 animate-spin" /></div>;
  if (loadError) return <div role="alert">Unable to load finance controls. <Button onClick={load}>Retry</Button></div>;

  return <div className="space-y-5">
    {can("finance.bank-reconciliations.create") && <section className="space-y-3 rounded-2xl border bg-white p-5 shadow-sm"><div className="flex items-center gap-2"><Landmark className="h-5 w-5" /><h2 className="font-semibold">Create Bank Reconciliation</h2></div><div className="grid gap-3 md:grid-cols-3"><div><Label>Bank Account</Label><Select value={form.bankAccountId} onValueChange={(value) => setForm({ ...form, bankAccountId: value })}><SelectTrigger><SelectValue placeholder="Select bank" /></SelectTrigger><SelectContent>{bankAccounts.map((bank) => <SelectItem key={bank.id} value={bank.id}>{bank.bankName} — {bank.accountName}</SelectItem>)}</SelectContent></Select></div><div><Label>Statement Start</Label><Input type="date" value={form.statementStartDate} onChange={(e) => setForm({ ...form, statementStartDate: e.target.value })} /></div><div><Label>Statement End</Label><Input type="date" value={form.statementEndDate} onChange={(e) => setForm({ ...form, statementEndDate: e.target.value })} /></div><div><Label>Opening Balance</Label><Input type="number" value={form.statementOpeningBalance} onChange={(e) => setForm({ ...form, statementOpeningBalance: e.target.value })} /></div><div><Label>Closing Balance</Label><Input type="number" value={form.statementClosingBalance} onChange={(e) => setForm({ ...form, statementClosingBalance: e.target.value })} /></div><div><Label>Note</Label><Input value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div></div><div><Label>Statement Lines — one per row: date, signed amount, reference, description</Label><textarea className="min-h-32 w-full rounded-md border px-3 py-2 font-mono text-sm" value={form.linesText} onChange={(e) => setForm({ ...form, linesText: e.target.value })} /></div><Button grant="finance.bank-reconciliations.create" can={can} disabled={saving || !form.bankAccountId} onClick={() => run("finance.bank-reconciliations.create", async () => { const lines = parseStatementLines(form.linesText); await createBankReconciliation({ ...form, statementOpeningBalance: Number(form.statementOpeningBalance), statementClosingBalance: Number(form.statementClosingBalance), lines }); }, "Bank reconciliation created")}><Plus className="mr-2 h-4 w-4" />Create Reconciliation</Button></section>}
    {reconciliations.map((recon) => <section key={recon.id} className="overflow-hidden rounded-2xl border bg-white shadow-sm"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><div className="flex items-center gap-2"><h3 className="font-semibold">{recon.bankAccount?.bankName} — {recon.bankAccount?.accountName}</h3>{statusBadge(recon.status)}</div><p className="text-sm text-slate-500">{String(recon.statementStartDate).slice(0, 10)} to {String(recon.statementEndDate).slice(0, 10)} · Statement close {formatMoney(recon.statementClosingBalance)}</p>{recon.status === "COMPLETED" && <p className="text-sm text-emerald-700">Book {formatMoney(recon.bookBalance)} · Difference {formatMoney(recon.difference)}</p>}</div>{recon.status === "DRAFT" && <div className="flex gap-2"><Button grant="finance.bank-reconciliations.auto-match" can={can} variant="outline" disabled={saving} onClick={() => run("finance.bank-reconciliations.auto-match", () => autoMatchBankReconciliation(recon.id), "Matching completed")}><RefreshCw className="mr-2 h-4 w-4" />Auto Match</Button><Button grant="finance.bank-reconciliations.complete" can={can} disabled={saving} onClick={() => run("finance.bank-reconciliations.complete", () => completeBankReconciliation(recon.id), "Reconciliation completed")}><CheckCircle2 className="mr-2 h-4 w-4" />Complete</Button></div>}</div><Table><TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Reference</TableHead><TableHead>Description</TableHead><TableHead className="text-right">Amount</TableHead><TableHead>Status</TableHead><TableHead>Matched Book Transaction</TableHead><TableHead className="text-right">Action</TableHead></TableRow></TableHeader><TableBody>{(recon.lines || []).map((line) => <TableRow key={line.id}><TableCell>{String(line.transactionDate).slice(0, 10)}</TableCell><TableCell>{line.reference || "-"}</TableCell><TableCell>{line.description || "-"}</TableCell><TableCell className="text-right">{formatMoney(line.amount)}</TableCell><TableCell>{statusBadge(line.status)}</TableCell><TableCell>{line.matchedTransaction ? `${line.matchedTransaction.type} · ${formatMoney(line.matchedTransaction.impact)}` : recon.status === "DRAFT" && line.status === "UNMATCHED" && can("finance.bank-reconciliations.match") ? <Select onOpenChange={open => { if (open) loadMatches(recon.id, line.id); }} value={manualMatches[line.id] || ""} onValueChange={(value) => setManualMatches({ ...manualMatches, [line.id]: value })}><SelectTrigger className="min-w-56"><SelectValue placeholder="Select transaction" /></SelectTrigger><SelectContent>{(matchOptions[line.id] || []).map((tx) => <SelectItem key={tx.id} value={tx.id}>{String(tx.transactionAt).slice(0, 10)} · {tx.type} · {formatMoney(tx.impact)}</SelectItem>)}</SelectContent></Select> : "-"}</TableCell><TableCell className="text-right">{recon.status === "DRAFT" && line.status === "UNMATCHED" && <div className="flex justify-end gap-1"><Button grant="finance.bank-reconciliations.match" can={can} size="sm" variant="outline" disabled={!manualMatches[line.id] || saving} onClick={() => run("finance.bank-reconciliations.match", () => matchBankStatementLine(recon.id, line.id, { action: "MATCH", bankTransactionId: manualMatches[line.id] }), "Statement line matched")}>Match</Button><Button grant="finance.bank-reconciliations.match" can={can} size="sm" variant="ghost" disabled={saving} onClick={() => run("finance.bank-reconciliations.match", () => matchBankStatementLine(recon.id, line.id, { action: "IGNORE", note: "Reviewed bank-only line" }), "Statement line ignored")}>Ignore</Button></div>}</TableCell></TableRow>)}</TableBody></Table></section>)}
  </div>;
}
