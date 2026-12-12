import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BookOpenCheck, BriefcaseBusiness, CalendarRange, FileBarChart, Landmark, Loader2, LockKeyhole, Plus, ReceiptText, RefreshCw, RotateCcw, Scale, ShieldCheck } from "lucide-react";

import ProductsHeader from "@/components/ui/ProductHeader";
import { appToast } from "@/components/ui/AppToast";
import Button from "./FinanceGrantedButton";
import { FinanceIdentityBoundary, useAdvancedFinanceAccess } from "./advancedFinanceAccess";
import { FINANCE_ACCOUNTING_VIEWS } from "@/utils/permissions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { getFinanceOperationsOptions } from "@/services/financeOperationsService";
import { useCurrency } from "@/context/CurrencyContext";
import {
  changeFiscalPeriod,
  createChartAccount,
  createFiscalPeriod,
  getChartAccounts,
  getFinancialStatements,
  getFiscalPeriods,
  getGeneralLedger,
  getPeriodClosePreview,
  syncAccounting,
  updateChartAccount,
} from "@/services/accountingService";
import { BankReconciliationControls, TaxControls } from "./ComplianceControls";
import PlanningControls from "./PlanningControls";
import FinancePageShell from "./FinancePageShell";

const today = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const monthStart = () => `${today().slice(0, 7)}-01`;
const monthEnd = () => {
  const [year, month] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
};
const badge = (status) => {
  const value = String(status || "").toUpperCase();
  const tone = value === "OPEN" ? "bg-emerald-100 text-emerald-700" : value === "LOCKED" ? "bg-rose-100 text-rose-700" : "bg-amber-100 text-amber-700";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{value}</span>;
};
const scrollableTableClassName = "max-h-[28rem] overflow-auto rounded-2xl border bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900 [&_[data-slot=table-container]]:overflow-visible";
const stickyTableHeaderClassName = "sticky top-0 z-10 bg-slate-200 dark:bg-slate-800";

export default function AccountingSetup() {
  return <FinanceIdentityBoundary component={AccountingSetupContent} views={FINANCE_ACCOUNTING_VIEWS} />;
}

function AccountingSetupContent() {
  const { can, verify, read } = useAdvancedFinanceAccess();
  const { formatMoney } = useCurrency();
  const canLedger = can("finance.account-statement.view");
  const statementScopes = { profitLoss: "finance.profit-loss.view", balanceSheet: "finance.balance-sheet.view", cashFlow: "finance.cash-flow.view", trialBalance: "finance.trial-balance.view" };
  const canStatement = name => can(statementScopes[name]);
  const canStatements = Object.keys(statementScopes).some(canStatement);
  const tabScopes = { accounts: "finance.accounts.view", periods: "finance.fiscal-periods.view", tax: ["finance.tax-codes.view", "finance.tax-summary.view"], "bank-recon": "finance.bank-reconciliations.view", planning: ["finance.fixed-assets.view", "finance.budgets.view", "finance.payroll-accounting.view"], ledger: "finance.account-statement.view", statements: Object.values(statementScopes) };
  const [selectedTab, setTab] = useState("accounts");
  const tab = can(tabScopes[selectedTab]) ? selectedTab : Object.keys(tabScopes).find(key => can(tabScopes[key]));
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [lookup, setLookup] = useState({});
  const [accounts, setAccounts] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [statements, setStatements] = useState(null);
  const [ledger, setLedger] = useState({ items: [], summary: {} });
  const [accountId, setAccountId] = useState("all");
  const [filters, setFilters] = useState({ startDate: monthStart(), endDate: today() });
  const [accountForm, setAccountForm] = useState({ code: "", name: "", category: "ASSET", normalBalance: "DEBIT", accountType: "OTHER", description: "" });
  const [periodForm, setPeriodForm] = useState({ name: today().slice(0, 7), startDate: monthStart(), endDate: monthEnd() });

  const loadBase = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(false);
      const [accountData, periodData, choices] = await Promise.all([
        read("finance.accounts.view", () => getChartAccounts({ limit: 250 }), {}),
        read("finance.fiscal-periods.view", getFiscalPeriods, {}),
        read(["finance.view", "finance.cash-registers.create", "finance.cash-registers.update", "finance.cash-sessions.open", "finance.cash-sessions.movement", "finance.cash-sessions.close", "finance.cash-sessions.view", "finance.journal-entries.create", "finance.fixed-assets.create", "finance.fixed-assets.dispose", "finance.payroll-accounting.pay", "finance.budgets.create", "finance.budgets.update", "finance.tax-codes.create", "finance.tax-codes.update", "finance.tax-adjustments.create", "finance.tax-accounting.sync", "finance.account-statement.view"], getFinanceOperationsOptions, {}),
      ]);
      verify(FINANCE_ACCOUNTING_VIEWS);
      setLookup(choices);
      setAccounts(accountData.accounts || []);
      setPeriods(periodData.fiscalPeriods || []);
    } catch (error) {
      setLoadError(true);
      appToast.error(error?.response?.data?.message || "Failed to load accounting setup");
    } finally { setLoading(false); }
  }, [read, verify]);

  useEffect(() => { loadBase(); }, [loadBase]);

  const execute = async (grant, work, message) => {
    try {
      verify(grant);
      setSaving(true);
      await work();
      verify(grant);
      appToast.success(message);
      await loadBase();
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Accounting operation failed");
    } finally { setSaving(false); }
  };

  const loadStatements = async () => {
    if (!Object.keys(statementScopes).some(canStatement)) return;
    setStatements(null);
    try {
      setSaving(true);
      verify(Object.values(statementScopes));
      const data = await getFinancialStatements(filters);
      verify(Object.values(statementScopes));
      setStatements(data);
      appToast.success("Financial statements refreshed");
    } catch (error) { appToast.error(error?.response?.data?.message || "Failed to load statements"); }
    finally { setSaving(false); }
  };

  const loadLedger = async () => {
    if (!can("finance.account-statement.view")) return;
    setLedger({ items: [], summary: {} });
    try {
      setSaving(true);
      const data = await getGeneralLedger({ ...filters, accountId: accountId === "all" ? undefined : accountId, limit: 500 });
      verify("finance.account-statement.view");
      setLedger(data);
    } catch (error) { appToast.error(error?.response?.data?.message || "Failed to load general ledger"); }
    finally { setSaving(false); }
  };

  const handleClosePeriod = async (period) => {
    try {
      setSaving(true);
      verify("finance.fiscal-periods.close");
      verify("finance.fiscal-periods.view");
      const preview = await getPeriodClosePreview(period.id);
      verify("finance.fiscal-periods.close");
      const message = `Close ${period.name}?\nRevenue after VAT: ${formatMoney(preview.revenue || 0)}\nExpenses: ${formatMoney(preview.expenses || 0)}\nNet income: ${formatMoney(preview.netIncome || 0)}\nPending VAT reclassification: ${formatMoney(preview.pendingTaxReclassification || 0)}\nDraft journals: ${preview.drafts || 0}\nDraft bank reconciliations: ${preview.draftReconciliations || 0}\nUnposted payrolls: ${preview.unpostedPayrolls || 0}\nPending asset depreciation: ${preview.pendingDepreciationAssets || 0}`;
      if (!window.confirm(message)) return;
      verify("finance.fiscal-periods.close");
      await changeFiscalPeriod(period.id, "close");
      verify("finance.fiscal-periods.close");
      appToast.success("Fiscal period closed and net income transferred to retained earnings");
      await loadBase();
    } catch (error) { appToast.error(error?.response?.data?.message || "Failed to close fiscal period"); }
    finally { setSaving(false); }
  };

  const totalAccounts = useMemo(() => accounts.reduce((result, item) => ({ ...result, [item.category]: (result[item.category] || 0) + 1 }), {}), [accounts]);

  if (loading) return <div className="flex min-h-[70vh] items-center justify-center"><Loader2 className="h-8 w-8 animate-spin" /></div>;

  if (loadError) return <div role="alert">Unable to load accounting. <Button onClick={loadBase}>Retry</Button></div>;

  return (
    <FinancePageShell contentClassName="space-y-5">
        <header className="flex flex-col gap-3 md:flex-row md:items-start md:justify-between">
          <div className="space-y-1"><ProductsHeader title="Accounting Control" breadcrumbs={[{ label: "Dashboard" }, { label: "Accounting Control", active: true }]} /><p className="text-sm text-slate-500 dark:text-slate-400">Chart of accounts, VAT controls, bank reconciliation, fixed assets, payroll accounting, budgets and journal-backed statements.</p></div>
          <div className="flex gap-2"><Button variant="outline" onClick={loadBase}><RefreshCw className="mr-2 h-4 w-4" />Refresh</Button><Button grant="finance.accounting.sync" can={can} disabled={saving || !can("finance.accounting.sync")} onClick={() => { if (can("finance.accounting.sync")) execute("finance.accounting.sync", () => syncAccounting(250), "Operational transactions synchronized"); }}><RotateCcw className="mr-2 h-4 w-4" />Sync Posting</Button></div>
        </header>

        {can("finance.accounts.view") && <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {[["Assets", totalAccounts.ASSET], ["Liabilities", totalAccounts.LIABILITY], ["Equity", totalAccounts.EQUITY], ["Revenue", totalAccounts.REVENUE], ["Expenses", totalAccounts.EXPENSE]].map(([label, value]) => <div key={label} className="rounded-xl border bg-white p-4"><p className="text-xs font-semibold uppercase text-slate-500">{label}</p><p className="mt-1 text-2xl font-bold">{value || 0}</p></div>)}
        </div>}

        <div className="flex flex-wrap gap-2 rounded-xl border bg-white p-2">
          {[ ["accounts", "Chart of Accounts", BookOpenCheck], ["periods", "Fiscal Periods", CalendarRange], ["tax", "VAT & Tax", ReceiptText], ["bank-recon", "Bank Reconciliation", Landmark], ["planning", "Assets, Payroll & Budget", BriefcaseBusiness], ["ledger", "General Ledger", Scale], ["statements", "Statements", FileBarChart] ].filter(([key]) => can(tabScopes[key])).map(([key, label, Icon]) => <Button key={key} variant={tab === key ? "default" : "ghost"} onClick={() => setTab(key)}>{React.createElement(Icon, { className: "mr-2 h-4 w-4" })}{label}</Button>)}
        </div>

        {tab === "accounts" && <div className="grid items-start gap-5 xl:grid-cols-[380px_1fr]">
          {can("finance.accounts.create") && <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm">
            <h2 className="font-semibold">Create Account</h2>
            <div><Label>Code</Label><Input value={accountForm.code} onChange={(e) => setAccountForm({ ...accountForm, code: e.target.value })} /></div>
            <div><Label>Name</Label><Input value={accountForm.name} onChange={(e) => setAccountForm({ ...accountForm, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3"><div><Label>Category</Label><Select value={accountForm.category} onValueChange={(value) => setAccountForm({ ...accountForm, category: value, normalBalance: ["ASSET", "EXPENSE"].includes(value) ? "DEBIT" : "CREDIT" })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["ASSET", "LIABILITY", "EQUITY", "REVENUE", "EXPENSE"].map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></div><div><Label>Normal Balance</Label><Select value={accountForm.normalBalance} onValueChange={(value) => setAccountForm({ ...accountForm, normalBalance: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="DEBIT">DEBIT</SelectItem><SelectItem value="CREDIT">CREDIT</SelectItem></SelectContent></Select></div></div>
            <div><Label>Journal Type</Label><Select value={accountForm.accountType} onValueChange={(value) => setAccountForm({ ...accountForm, accountType: value })}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{["CASH", "BANK", "RECEIVABLE", "PAYABLE", "REVENUE", "EXPENSE", "EQUITY", "INVENTORY", "COGS", "OTHER"].map((item) => <SelectItem key={item} value={item}>{item}</SelectItem>)}</SelectContent></Select></div>
            <div><Label>Description</Label><Input value={accountForm.description} onChange={(e) => setAccountForm({ ...accountForm, description: e.target.value })} /></div>
            <Button grant="finance.accounts.create" can={can} className="w-full" disabled={saving} onClick={() => execute("finance.accounts.create", async () => { await createChartAccount(accountForm); setAccountForm({ code: "", name: "", category: "ASSET", normalBalance: "DEBIT", accountType: "OTHER", description: "" }); }, "Account created")}><Plus className="mr-2 h-4 w-4" />Add Account</Button>
          </section>}
          <section className={scrollableTableClassName}><Table className="min-w-[760px]"><TableHeader className={stickyTableHeaderClassName}><TableRow><TableHead>Code</TableHead><TableHead>Account</TableHead><TableHead>Category</TableHead><TableHead>Normal</TableHead><TableHead>Type</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{accounts.map((item) => <TableRow key={item.id}><TableCell className="font-mono font-semibold">{item.code}</TableCell><TableCell><p className="font-medium">{item.name}</p>{item.systemKey && <p className="text-xs text-slate-500">{item.systemKey}</p>}</TableCell><TableCell>{item.category}</TableCell><TableCell>{item.normalBalance}</TableCell><TableCell>{item.accountType}</TableCell><TableCell>{item.active ? <span className="text-emerald-600">Active</span> : <span className="text-slate-500">Inactive</span>}</TableCell><TableCell className="text-right">{item.systemKey ? <span className="inline-flex items-center gap-1 text-xs font-medium text-slate-500" title="System accounts are protected"><LockKeyhole className="h-3.5 w-3.5" />Protected</span> : <Button grant="finance.accounts.update" can={can} size="sm" variant="outline" disabled={saving} onClick={() => execute("finance.accounts.update", () => updateChartAccount(item.id, { active: !item.active }), item.active ? "Account deactivated" : "Account activated")}>{item.active ? "Deactivate" : "Activate"}</Button>}</TableCell></TableRow>)}</TableBody></Table></section>
        </div>}

        {tab === "periods" && <div className="grid items-start gap-5 xl:grid-cols-[380px_1fr]">
          {can("finance.fiscal-periods.create") && <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm"><h2 className="font-semibold">Create Fiscal Period</h2><div><Label>Name</Label><Input value={periodForm.name} onChange={(e) => setPeriodForm({ ...periodForm, name: e.target.value })} /></div><div><Label>Start Date</Label><Input type="date" value={periodForm.startDate} onChange={(e) => setPeriodForm({ ...periodForm, startDate: e.target.value })} /></div><div><Label>End Date</Label><Input type="date" value={periodForm.endDate} onChange={(e) => setPeriodForm({ ...periodForm, endDate: e.target.value })} /></div><Button grant="finance.fiscal-periods.create" can={can} className="w-full" disabled={saving} onClick={() => execute("finance.fiscal-periods.create", () => createFiscalPeriod(periodForm), "Fiscal period created")}><Plus className="mr-2 h-4 w-4" />Create Period</Button><p className="text-xs text-slate-500">Closed periods can be reopened. Locked periods are permanently immutable.</p></section>}
          <section className={scrollableTableClassName}><Table className="min-w-[680px]"><TableHeader className={stickyTableHeaderClassName}><TableRow><TableHead>Period</TableHead><TableHead>Range</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Net Income</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader><TableBody>{periods.map((item) => <TableRow key={item.id}><TableCell className="font-semibold">{item.name}</TableCell><TableCell>{String(item.startDate).slice(0, 10)} — {String(item.endDate).slice(0, 10)}</TableCell><TableCell>{badge(item.status)}</TableCell><TableCell className="text-right">{item.closedNetIncome === null || item.closedNetIncome === undefined ? "-" : formatMoney(item.closedNetIncome)}</TableCell><TableCell><div className="flex justify-end gap-2">{item.status === "OPEN" && <Button size="sm" variant="outline" disabled={saving} grant="finance.fiscal-periods.close" can={can} onClick={() => handleClosePeriod(item)}><LockKeyhole className="mr-1 h-3.5 w-3.5" />Close & Transfer</Button>}{item.status === "CLOSED" && <><Button grant="finance.fiscal-periods.reopen" can={can} size="sm" variant="outline" disabled={saving} onClick={() => execute("finance.fiscal-periods.reopen", () => changeFiscalPeriod(item.id, "reopen"), "Fiscal period reopened")}><RotateCcw className="mr-1 h-3.5 w-3.5" />Reopen</Button><Button grant="finance.fiscal-periods.lock" can={can} size="sm" disabled={saving} onClick={() => execute("finance.fiscal-periods.lock", () => changeFiscalPeriod(item.id, "lock"), "Fiscal period permanently locked")}><ShieldCheck className="mr-1 h-3.5 w-3.5" />Lock</Button></>}</div></TableCell></TableRow>)}</TableBody></Table></section>
        </div>}

        {tab === "tax" && <TaxControls accounts={can("finance.accounts.view") ? accounts : lookup.chartAccounts || []} periods={can("finance.fiscal-periods.view") ? periods : lookup.fiscalPeriods || []} taxChoices={lookup.taxCodes || []} formatMoney={formatMoney} />}

        {tab === "bank-recon" && <BankReconciliationControls formatMoney={formatMoney} />}

        {tab === "planning" && <PlanningControls accounts={can("finance.accounts.view") ? accounts : lookup.chartAccounts || []} formatMoney={formatMoney} />}

        {((tab === "ledger" && canLedger) || (tab === "statements" && canStatements)) && <section className="space-y-4 rounded-2xl border bg-white p-5 shadow-sm"><div className="flex flex-wrap items-end gap-3"><div><Label>Start Date</Label><Input type="date" value={filters.startDate} onChange={(e) => setFilters({ ...filters, startDate: e.target.value })} /></div><div><Label>End Date</Label><Input type="date" value={filters.endDate} onChange={(e) => setFilters({ ...filters, endDate: e.target.value })} /></div>{tab === "ledger" && canLedger && <div className="min-w-64"><Label>Account</Label><Select value={accountId} onValueChange={setAccountId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All accounts</SelectItem>{(can("finance.accounts.view") ? accounts : lookup.chartAccounts || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.code} — {item.name}</SelectItem>)}</SelectContent></Select></div>}<Button disabled={saving} onClick={tab === "ledger" ? loadLedger : loadStatements}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}Generate</Button></div></section>}

        {tab === "ledger" && canLedger && <section className={scrollableTableClassName}><Table className="min-w-[900px]"><TableHeader className={stickyTableHeaderClassName}><TableRow><TableHead>Date</TableHead><TableHead>Entry</TableHead><TableHead>Account</TableHead><TableHead>Description</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader><TableBody>{(ledger.items || []).map((item) => <TableRow key={item.id}><TableCell>{String(item.date).slice(0, 10)}</TableCell><TableCell>{item.entryNo}</TableCell><TableCell>{item.accountCode} — {item.accountName}</TableCell><TableCell>{item.description}</TableCell><TableCell className="text-right">{formatMoney(item.debit)}</TableCell><TableCell className="text-right">{formatMoney(item.credit)}</TableCell><TableCell className="text-right font-semibold">{formatMoney(item.balance)}</TableCell></TableRow>)}</TableBody></Table></section>}

        {tab === "statements" && canStatements && !statements && (
          <section className="flex min-h-44 items-center justify-center rounded-2xl border border-dashed bg-white p-6 text-center shadow-sm dark:border-slate-700 dark:bg-slate-900">
            <div><FileBarChart className="mx-auto h-8 w-8 text-slate-400" /><p className="mt-3 font-medium">Generate financial statements</p><p className="mt-1 text-sm text-slate-500">Select a date range above, then generate the latest journal-backed reports.</p></div>
          </section>
        )}

        {tab === "statements" && canStatements && statements && (
          <div className="grid gap-5 xl:grid-cols-2">
            {canStatement("profitLoss") && statements.profitLoss && <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold">Profit & Loss</h2>
              <div className="mb-4 space-y-2">
                <div className="flex justify-between"><span>Revenue</span><b>{formatMoney(statements.profitLoss.summary.totalRevenue)}</b></div>
                <div className="flex justify-between"><span>Expenses</span><b>{formatMoney(statements.profitLoss.summary.totalExpenses)}</b></div>
                <div className="flex justify-between border-t pt-2 text-lg"><span>Net Profit</span><b>{formatMoney(statements.profitLoss.summary.netProfit)}</b></div>
              </div>
              <div className="max-h-80 overflow-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible"><Table><TableHeader className={stickyTableHeaderClassName}><TableRow><TableHead>Account</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader><TableBody>{statements.profitLoss.items.map((item) => <TableRow key={`${item.section}-${item.id}`}><TableCell>{item.accountCode} — {item.accountName}</TableCell><TableCell className="text-right">{formatMoney(item.amount)}</TableCell></TableRow>)}</TableBody></Table></div>
            </section>}
            {canStatement("balanceSheet") && statements.balanceSheet && <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold">Balance Sheet</h2>
              <div className="mb-4 space-y-2">
                <div className="flex justify-between"><span>Assets</span><b>{formatMoney(statements.balanceSheet.summary.assets)}</b></div>
                <div className="flex justify-between"><span>Liabilities</span><b>{formatMoney(statements.balanceSheet.summary.liabilities)}</b></div>
                <div className="flex justify-between"><span>Equity</span><b>{formatMoney(statements.balanceSheet.summary.equity)}</b></div>
                <div className="flex justify-between border-t pt-2"><span>Difference</span><b>{formatMoney(statements.balanceSheet.summary.difference)}</b></div>
              </div>
              <div className="max-h-80 overflow-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible"><Table><TableHeader className={stickyTableHeaderClassName}><TableRow><TableHead>Section</TableHead><TableHead>Account</TableHead><TableHead className="text-right">Amount</TableHead></TableRow></TableHeader><TableBody>{statements.balanceSheet.items.map((item) => <TableRow key={`${item.section}-${item.id}`}><TableCell>{item.section}</TableCell><TableCell>{item.account || item.accountName}</TableCell><TableCell className="text-right">{formatMoney(item.amount)}</TableCell></TableRow>)}</TableBody></Table></div>
            </section>}
            {canStatement("cashFlow") && statements.cashFlow && <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold">Cash Flow</h2>
              <div className="space-y-2">
                <div className="flex justify-between"><span>Cash and bank inflow</span><b>{formatMoney(statements.cashFlow.summary.inflow)}</b></div>
                <div className="flex justify-between"><span>Cash and bank outflow</span><b>{formatMoney(statements.cashFlow.summary.outflow)}</b></div>
                <div className="flex justify-between border-t pt-2 text-lg"><span>Net Cash Flow</span><b>{formatMoney(statements.cashFlow.summary.netCashFlow)}</b></div>
              </div>
            </section>}
            {((canStatement("trialBalance") && statements.trialBalance) || (canStatement("balanceSheet") && statements.balanceSheet)) && <section className="rounded-2xl border bg-white p-5 shadow-sm">
              <h2 className="mb-4 font-semibold">Control Check</h2>
              <div className="space-y-2">
                {canStatement("trialBalance") && statements.trialBalance && <div className="flex justify-between"><span>Trial balance difference</span><b>{formatMoney(statements.trialBalance.summary.difference)}</b></div>}
                {canStatement("trialBalance") && statements.trialBalance && <div className="flex justify-between"><span>Trial balance</span><b>{statements.trialBalance.summary.balanced ? "Balanced" : "Out of balance"}</b></div>}
                {canStatement("balanceSheet") && statements.balanceSheet && <div className="flex justify-between"><span>Balance sheet</span><b>{statements.balanceSheet.summary.balanced ? "Balanced" : "Out of balance"}</b></div>}
              </div>
            </section>}
            {canStatement("trialBalance") && statements.trialBalance && <section className="rounded-2xl border bg-white p-5 shadow-sm xl:col-span-2">
              <h2 className="mb-4 font-semibold">Trial Balance</h2>
              <div className="max-h-80 overflow-auto rounded-lg border [&_[data-slot=table-container]]:overflow-visible"><Table><TableHeader className={stickyTableHeaderClassName}><TableRow><TableHead>Code</TableHead><TableHead>Account</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead></TableRow></TableHeader><TableBody>{statements.trialBalance.items.map((item) => <TableRow key={item.id}><TableCell>{item.accountCode}</TableCell><TableCell>{item.accountName}</TableCell><TableCell className="text-right">{formatMoney(item.debit)}</TableCell><TableCell className="text-right">{formatMoney(item.credit)}</TableCell></TableRow>)}</TableBody></Table></div>
            </section>}
          </div>
        )}
    </FinancePageShell>
  );
}
