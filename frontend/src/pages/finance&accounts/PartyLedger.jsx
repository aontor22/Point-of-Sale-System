import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Download,
  Loader2,
  PlusCircle,
  Printer,
  RefreshCw,
  Search,
} from "lucide-react";

import ProductsHeader from "@/components/ui/ProductHeader";
import { appToast } from "@/components/ui/AppToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  createPartySettlement,
  getLedgerOptions,
  getLedgerParties,
  getPartyStatement,
} from "@/services/ledgerService";
import FinancePageShell from "./FinancePageShell";
import { getStoredUser, hasPermission } from "@/utils/permissions";

const ledgerPermission = (type, action) => `ledgers.${type.toLowerCase()}.${action}`;
const canViewLedger = type => hasPermission(ledgerPermission(type, "view"));
const canExportLedger = type => canViewLedger(type) && hasPermission(ledgerPermission(type, "export"));
const canSettleLedger = (party, type) => canViewLedger(party) && (type !== undefined
  ? settlementTypes[party]?.some(([value, , key]) => value === type && hasPermission(key))
  : settlementTypes[party]?.some(([, , key]) => hasPermission(key)));
const sameOwner = (owner, current) => Boolean(owner?.id && owner?.companyId && owner.id === current?.id && owner.companyId === current?.companyId);


const money = (value) => Number(value || 0).toLocaleString(undefined, {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formatDate = (value) => {
  if (!value) return "-";
  return new Date(value).toLocaleDateString();
};

const makeRequestId = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `ledger-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
};

const todayInput = () => {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
};

const escapeHtml = (value) =>
  String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");

const settlementTypes = {
  CUSTOMER: [
    ["CUSTOMER_RECEIPT", "Receive customer payment", "ledgers.customer.receipt"],
    ["CUSTOMER_REFUND", "Refund customer", "ledgers.customer.refund"],
    ["ADJUSTMENT", "Balance adjustment", "ledgers.customer.adjust"],
  ],
  SUPPLIER: [
    ["SUPPLIER_PAYMENT", "Pay supplier", "ledgers.supplier.payment"],
    ["SUPPLIER_REFUND", "Receive supplier refund", "ledgers.supplier.refund"],
    ["ADJUSTMENT", "Balance adjustment", "ledgers.supplier.adjust"],
  ],
};

const allowedSettlementTypes = party => (settlementTypes[party] || []).filter(([, , key]) => hasPermission(key));

const transactionLabel = (value) =>
  String(value || "")
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (letter) => letter.toUpperCase());

export default function PartyLedger() {
  const owner = getStoredUser();
  const customer = canViewLedger("CUSTOMER");
  const supplier = canViewLedger("SUPPLIER");
  if (!customer && !supplier) return null;
  return <PartyLedgerContent key={JSON.stringify([owner?.companyId, owner?.id, customer, supplier, ...allowedSettlementTypes("CUSTOMER").map(row => row[0]), ...allowedSettlementTypes("SUPPLIER").map(row => row[0])])} />;
}

function PartyLedgerContent() {
  const canViewCustomers = canViewLedger("CUSTOMER");
  const canViewSuppliers = canViewLedger("SUPPLIER");
  const [partyType, setPartyType] = useState(canViewCustomers ? "CUSTOMER" : "SUPPLIER");
  const canExport = canExportLedger(partyType);
  const canSettle = canSettleLedger(partyType);
  const [options, setOptions] = useState({ customers: [], suppliers: [], paymentMethods: [], transactionTypes: [] });
  const [parties, setParties] = useState([]);
  const [partyPagination, setPartyPagination] = useState(null);
  const [pageSummary, setPageSummary] = useState(null);
  const [selectedPartyId, setSelectedPartyId] = useState("");
  const [statement, setStatement] = useState(null);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [partyPage, setPartyPage] = useState(1);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [transactionType, setTransactionType] = useState("ALL");
  const [statementPage, setStatementPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [statementLoading, setStatementLoading] = useState(false);
  const [settlementOpen, setSettlementOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [form, setForm] = useState({
    type: allowedSettlementTypes(partyType)[0]?.[0] || "",
    amount: "",
    adjustmentImpact: "",
    paymentMethod: "CASH",
    referenceNo: "",
    effectiveAt: todayInput(),
    note: "",
    autoAllocate: true,
  });

  const selectedOptions = partyType === "CUSTOMER" ? options.customers : options.suppliers;
  const selectedParty = useMemo(
    () => selectedOptions.find((item) => item.id === selectedPartyId) || statement?.party || null,
    [selectedOptions, selectedPartyId, statement]
  );

  useEffect(() => {
    let active = true;
    const owner = getStoredUser();
    getLedgerOptions()
      .then((data) => {
        if (active && sameOwner(owner, getStoredUser())) setOptions(data || {});
      })
      .catch((error) => active && appToast.error(error.response?.data?.message || "Failed to load ledger options"));
    return () => { active = false; };
  }, [refreshVersion]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPartyPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;
    const owner = getStoredUser();
    if (!canViewLedger(partyType)) return;
    setLoading(true);
    getLedgerParties({ partyType, search: debouncedSearch, page: partyPage, limit: 10 })
      .then((data) => {
        if (!active || !sameOwner(owner, getStoredUser()) || !canViewLedger(partyType)) return;
        const rows = data?.parties || [];
        setParties(rows);
        setPartyPagination(data?.pagination || null);
        setPageSummary(data?.pageSummary || null);
        setSelectedPartyId((current) =>
          rows.some((row) => row.id === current) ? current : rows[0]?.id || ""
        );
      })
      .catch((error) => appToast.error(error.response?.data?.message || "Failed to load party balances"))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [partyType, debouncedSearch, partyPage, refreshVersion]);

  useEffect(() => {
    if (!selectedPartyId || !canViewLedger(partyType)) {
      setStatement(null);
      return;
    }
    let active = true;
    const owner = getStoredUser();
    setStatementLoading(true);
    getPartyStatement({
      partyType,
      partyId: selectedPartyId,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      transactionType,
      page: statementPage,
      limit: 50,
    })
      .then((data) => active && sameOwner(owner, getStoredUser()) && canViewLedger(partyType) && setStatement(data))
      .catch((error) => appToast.error(error.response?.data?.message || "Failed to load party statement"))
      .finally(() => active && setStatementLoading(false));
    return () => {
      active = false;
    };
  }, [partyType, selectedPartyId, startDate, endDate, transactionType, statementPage, refreshVersion]);

  const changePartyType = (value) => {
    if (!canViewLedger(value)) return;
    setParties([]);
    setPartyPagination(null);
    setPageSummary(null);
    setSettlementOpen(false);
    setPartyType(value);
    setSelectedPartyId("");
    setStatement(null);
    setSearch("");
    setDebouncedSearch("");
    setPartyPage(1);
    setStatementPage(1);
    setForm((current) => ({
      ...current,
      type: allowedSettlementTypes(value)[0]?.[0] || "",
    }));
  };

  const openSettlement = () => {
    if (!canSettleLedger(partyType)) return;
    if (!selectedPartyId) {
      appToast.error(`Select a ${partyType.toLowerCase()} first`);
      return;
    }
    setForm({
      type: allowedSettlementTypes(partyType)[0]?.[0] || "",
      amount: "",
      adjustmentImpact: "",
      paymentMethod: "CASH",
      referenceNo: "",
      effectiveAt: todayInput(),
      note: "",
      autoAllocate: true,
    });
    setSettlementOpen(true);
  };

  const submitSettlement = async (event) => {
    event.preventDefault();
    if (!canSettleLedger(partyType, form.type) || !selectedPartyId || saving) return;
    const isAdjustment = form.type === "ADJUSTMENT";
    const amount = isAdjustment ? Math.abs(Number(form.adjustmentImpact || 0)) : Number(form.amount || 0);
    if (!(amount > 0)) {
      appToast.error(isAdjustment ? "Enter a non-zero signed adjustment" : "Enter a valid amount");
      return;
    }

    try {
      setSaving(true);
      const result = await createPartySettlement({
        partyType,
        partyId: selectedPartyId,
        type: form.type,
        amount,
        adjustmentImpact: isAdjustment ? Number(form.adjustmentImpact) : undefined,
        paymentMethod: isAdjustment ? undefined : form.paymentMethod,
        referenceNo: form.referenceNo.trim() || undefined,
        effectiveAt: form.effectiveAt ? new Date(`${form.effectiveAt}T12:00:00`).toISOString() : undefined,
        note: form.note.trim() || undefined,
        autoAllocate: isAdjustment ? false : form.autoAllocate,
        requestId: makeRequestId(),
      });
      const unapplied = Number(result?.settlement?.unappliedAmount || 0);
      appToast.success(unapplied > 0 ? `Settlement saved. ${money(unapplied)} remains as advance.` : "Settlement saved and reconciled");
      setSettlementOpen(false);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(error.response?.data?.message || "Failed to process settlement");
    } finally {
      setSaving(false);
    }
  };

  const loadCompleteStatement = async () => {
    const owner = getStoredUser();
    const checkAccess = () => {
      if (!sameOwner(owner, getStoredUser()) || !canExportLedger(partyType)) throw new Error("Ledger export permission changed");
    };
    checkAccess();
    if (!selectedPartyId) throw new Error("Select a party first");
    const params = {
      partyType,
      partyId: selectedPartyId,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      transactionType,
      page: 1,
      limit: 200,
      export: 1,
    };
    const first = await getPartyStatement(params);
    checkAccess();
    const totalPages = Number(first?.pagination?.totalPages || 1);
    const items = [...(first?.items || [])];
    for (let page = 2; page <= totalPages; page += 1) {
      checkAccess();
      const next = await getPartyStatement({ ...params, page });
      checkAccess();
      items.push(...(next?.items || []));
    }
    return { ...first, items };
  };

  const exportCsv = async () => {
    if (!canExportLedger(partyType)) return;
    const owner = getStoredUser();
    try {
      setExporting(true);
      const complete = await loadCompleteStatement();
      if (!sameOwner(owner, getStoredUser()) || !canExportLedger(partyType)) return;
      if (!complete.items.length) {
        appToast.error("No statement rows to export");
        return;
      }
      const rows = [
        ["Date", "Type", "Reference", "Description", "Debit", "Credit", "Running Balance"],
        ...complete.items.map((item) => [
          formatDate(item.date),
          transactionLabel(item.type),
          item.reference,
          item.description,
          item.debit,
          item.credit,
          item.runningBalance,
        ]),
      ];
      const csv = rows
        .map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(","))
        .join("\n");
      const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${partyType.toLowerCase()}-${selectedParty?.code || "statement"}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      appToast.error(error.response?.data?.message || error.message || "Failed to export statement");
    } finally {
      setExporting(false);
    }
  };

  const printCompleteStatement = async () => {
    if (!canExportLedger(partyType)) return;
    const owner = getStoredUser();
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      appToast.error("Allow pop-ups to print the complete statement");
      return;
    }
    printWindow.opener = null;
    printWindow.document.write("<p style='font-family:Arial;padding:24px'>Preparing statement…</p>");
    try {
      setPrinting(true);
      const complete = await loadCompleteStatement();
      if (!sameOwner(owner, getStoredUser()) || !canExportLedger(partyType)) { printWindow.close(); return; }
      const party = complete?.party || selectedParty || {};
      const summaryData = complete?.summary || {};
      const tableRows = (complete?.items || []).map((item) => `
        <tr>
          <td>${escapeHtml(formatDate(item.date))}</td>
          <td>${escapeHtml(transactionLabel(item.type))}</td>
          <td>${escapeHtml(item.reference)}</td>
          <td>${escapeHtml(item.description)}</td>
          <td class="number">${item.debit ? escapeHtml(money(item.debit)) : "-"}</td>
          <td class="number">${item.credit ? escapeHtml(money(item.credit)) : "-"}</td>
          <td class="number">${escapeHtml(money(item.runningBalance))}</td>
        </tr>`).join("");
      printWindow.document.open();
      printWindow.document.write(`<!doctype html><html><head><title>${escapeHtml(party.code || "Statement")}</title>
        <style>
          body{font-family:Arial,sans-serif;color:#111;margin:28px}h1{margin:0 0 4px;font-size:22px}p{margin:3px 0}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:18px 0}.card{border:1px solid #ccc;padding:10px}.label{font-size:11px;text-transform:uppercase;color:#555}.value{font-size:17px;font-weight:700;margin-top:4px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{border:1px solid #ccc;padding:6px;text-align:left}th{background:#f2f2f2}.number{text-align:right}@page{size:A4 landscape;margin:12mm}
        </style></head><body>
        <h1>${escapeHtml(party.name || "Party Statement")}</h1>
        <p>${escapeHtml(party.code || "-")} · ${partyType === "CUSTOMER" ? "Customer receivable" : "Supplier payable"}</p>
        <p>${escapeHtml(startDate || "Beginning")} — ${escapeHtml(endDate || "Today")}</p>
        <div class="summary">
          <div class="card"><div class="label">Outstanding</div><div class="value">${escapeHtml(money(summaryData.outstanding))}</div></div>
          <div class="card"><div class="label">Advance</div><div class="value">${escapeHtml(money(summaryData.advance))}</div></div>
          <div class="card"><div class="label">Overdue</div><div class="value">${escapeHtml(money(summaryData.overdue))}</div></div>
          <div class="card"><div class="label">Closing balance</div><div class="value">${escapeHtml(money(summaryData.currentBalance))}</div></div>
        </div>
        <table><thead><tr><th>Date</th><th>Type</th><th>Reference</th><th>Description</th><th>Debit</th><th>Credit</th><th>Balance</th></tr></thead><tbody>${tableRows || '<tr><td colspan="7">No statement entries.</td></tr>'}</tbody></table>
        </body></html>`);
      printWindow.document.close();
      printWindow.focus();
      printWindow.print();
    } catch (error) {
      printWindow.close();
      appToast.error(error.response?.data?.message || error.message || "Failed to print statement");
    } finally {
      setPrinting(false);
    }
  };

  const isAllocatableType = ["CUSTOMER_RECEIPT", "SUPPLIER_PAYMENT"].includes(form.type);
  const summary = statement?.summary;
  const aging = summary?.aging || {};

  return (
    <FinancePageShell contentClassName="space-y-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <ProductsHeader
              title="Customer & Supplier Ledger"
              breadcrumbs={[{ label: "Dashboard" }, { label: "Party Ledger", active: true }]}
            />
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Invoices, returns, payments, advances, aging and running balances in one statement.</p>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <Button variant="outline" onClick={() => setRefreshVersion((value) => value + 1)}><RefreshCw />Refresh</Button>
            {canExport && <Button variant="outline" onClick={exportCsv} disabled={exporting}>{exporting ? <Loader2 className="animate-spin" /> : <Download />}CSV</Button>}
            {canExport && <Button variant="outline" onClick={printCompleteStatement} disabled={printing}>{printing ? <Loader2 className="animate-spin" /> : <Printer />}Print</Button>}
            {canSettle && <Button onClick={openSettlement}><PlusCircle />New Settlement</Button>}
          </div>
        </div>

        <div className="grid items-start gap-4 xl:grid-cols-[360px_1fr]">
          <section className="self-start space-y-4 rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 print:hidden">
            <div className="grid grid-cols-2 gap-2">
              {canViewCustomers && <Button variant={partyType === "CUSTOMER" ? "default" : "outline"} onClick={() => changePartyType("CUSTOMER")}>Customers</Button>}
              {canViewSuppliers && <Button variant={partyType === "SUPPLIER" ? "default" : "outline"} onClick={() => changePartyType("SUPPLIER")}>Suppliers</Button>}
            </div>
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" placeholder={`Search ${partyType.toLowerCase()}s`} />
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-lg bg-amber-50 p-3 dark:bg-amber-950/30"><span className="text-slate-500">Page outstanding</span><strong className="mt-1 block text-base">{money(pageSummary?.outstanding)}</strong></div>
              <div className="rounded-lg bg-emerald-50 p-3 dark:bg-emerald-950/30"><span className="text-slate-500">Page advance</span><strong className="mt-1 block text-base">{money(pageSummary?.advance)}</strong></div>
            </div>

            <div className="max-h-[570px] space-y-2 overflow-y-auto pr-1">
              {loading ? (
                <div className="flex justify-center py-12"><Loader2 className="animate-spin" /></div>
              ) : parties.length ? parties.map((party) => (
                <button
                  type="button"
                  key={party.id}
                  onClick={() => { setSelectedPartyId(party.id); setStatementPage(1); }}
                  className={`w-full rounded-lg border p-3 text-left transition ${selectedPartyId === party.id ? "border-blue-500 bg-blue-50 dark:bg-blue-950/30" : "hover:bg-slate-50 dark:border-slate-800 dark:hover:bg-slate-800"}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div><strong className="text-sm">{party.name}</strong><span className="block text-xs text-slate-500">{party.code}</span></div>
                    {party.creditLimitExceeded && <AlertTriangle className="h-4 w-4 text-red-500" />}
                  </div>
                  <div className="mt-2 flex justify-between text-xs"><span>Outstanding</span><strong>{money(party.outstanding)}</strong></div>
                  <div className="mt-1 flex justify-between text-xs"><span>Overdue</span><strong className={Number(party.overdue) > 0 ? "text-red-600" : ""}>{money(party.overdue)}</strong></div>
                </button>
              )) : <p className="py-12 text-center text-sm text-slate-500">No parties found.</p>}
            </div>

            <div className="flex items-center justify-between text-sm">
              <Button size="sm" variant="outline" disabled={partyPage <= 1} onClick={() => setPartyPage((value) => value - 1)}><ChevronLeft /></Button>
              <span>Page {partyPagination?.page || 1} of {partyPagination?.totalPages || 1}</span>
              <Button size="sm" variant="outline" disabled={partyPage >= (partyPagination?.totalPages || 1)} onClick={() => setPartyPage((value) => value + 1)}><ChevronRight /></Button>
            </div>
          </section>

          <main className="space-y-4">
            <section className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="grid gap-3 md:grid-cols-4 print:hidden">
                <div><Label>Start date</Label><Input type="date" value={startDate} onChange={(event) => { setStartDate(event.target.value); setStatementPage(1); }} /></div>
                <div><Label>End date</Label><Input type="date" value={endDate} onChange={(event) => { setEndDate(event.target.value); setStatementPage(1); }} /></div>
                <div className="md:col-span-2"><Label>Transaction type</Label><Select value={transactionType} onValueChange={(value) => { setTransactionType(value); setStatementPage(1); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="ALL">All transactions</SelectItem>{(options.transactionTypes || []).map((type) => <SelectItem key={type} value={type}>{transactionLabel(type)}</SelectItem>)}</SelectContent></Select></div>
              </div>
              <div className="mt-4 flex flex-col gap-1 border-t pt-4 dark:border-slate-800 sm:flex-row sm:items-end sm:justify-between">
                <div><h2 className="text-xl font-semibold">{statement?.party?.name || "Select a party"}</h2><p className="text-sm text-slate-500">{statement?.party?.code || "-"} · {partyType === "CUSTOMER" ? "Customer receivable" : "Supplier payable"}</p></div>
                <p className="text-sm text-slate-500">{startDate || "Beginning"} — {endDate || "Today"}</p>
              </div>
            </section>

            <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"><p className="text-xs uppercase text-slate-500">Outstanding</p><strong className="mt-1 block text-xl">{money(summary?.outstanding)}</strong></div>
              <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"><p className="text-xs uppercase text-slate-500">Advance</p><strong className="mt-1 block text-xl text-emerald-600">{money(summary?.advance)}</strong></div>
              <div className="rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"><p className="text-xs uppercase text-slate-500">Overdue</p><strong className="mt-1 block text-xl text-red-600">{money(summary?.overdue)}</strong></div>
              <div className={`rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${summary?.creditLimitExceeded ? "border-red-500" : ""}`}><p className="text-xs uppercase text-slate-500">Available credit</p><strong className="mt-1 block text-xl">{summary?.availableCredit === null || summary?.availableCredit === undefined ? "Unlimited" : money(summary.availableCredit)}</strong></div>
            </section>

            <section className="grid gap-2 rounded-xl border bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:grid-cols-5">
              {[['Not due', aging.notDue], ['0–30 days', aging.bucket0To30], ['31–60 days', aging.bucket31To60], ['61–90 days', aging.bucket61To90], ['90+ days', aging.bucket90Plus]].map(([label, value]) => <div key={label} className="rounded-lg bg-slate-50 p-3 dark:bg-slate-800"><p className="text-xs text-slate-500">{label}</p><strong>{money(value)}</strong></div>)}
            </section>

            <section className="overflow-hidden rounded-xl border bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Date</TableHead><TableHead>Type</TableHead><TableHead>Reference</TableHead><TableHead>Description</TableHead><TableHead className="text-right">Debit</TableHead><TableHead className="text-right">Credit</TableHead><TableHead className="text-right">Balance</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {statementLoading ? <TableRow><TableCell colSpan={7} className="h-32 text-center"><Loader2 className="mx-auto animate-spin" /></TableCell></TableRow> : statement?.items?.length ? statement.items.map((item) => <TableRow key={item.id}><TableCell>{formatDate(item.date)}</TableCell><TableCell>{transactionLabel(item.type)}</TableCell><TableCell>{item.reference}</TableCell><TableCell className="max-w-[280px] truncate">{item.description}</TableCell><TableCell className="text-right">{item.debit ? money(item.debit) : "-"}</TableCell><TableCell className="text-right">{item.credit ? money(item.credit) : "-"}</TableCell><TableCell className={`text-right font-semibold ${Number(item.runningBalance) < 0 ? "text-emerald-600" : ""}`}>{money(item.runningBalance)}</TableCell></TableRow>) : <TableRow><TableCell colSpan={7} className="h-32 text-center text-slate-500">No statement entries.</TableCell></TableRow>}
                  </TableBody>
                </Table>
              </div>
              <div className="flex items-center justify-between border-t p-3 text-sm dark:border-slate-800 print:hidden">
                <span>{statement?.pagination?.total || 0} entries</span>
                <div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={statementPage <= 1} onClick={() => setStatementPage((value) => value - 1)}><ChevronLeft /></Button><span>Page {statement?.pagination?.page || 1} of {statement?.pagination?.totalPages || 1}</span><Button size="sm" variant="outline" disabled={statementPage >= (statement?.pagination?.totalPages || 1)} onClick={() => setStatementPage((value) => value + 1)}><ChevronRight /></Button></div>
              </div>
            </section>
          </main>
        </div>
      <Dialog open={settlementOpen && canSettle} onOpenChange={setSettlementOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>New {partyType === "CUSTOMER" ? "Customer" : "Supplier"} Settlement</DialogTitle><DialogDescription>Record and reconcile payment for {selectedParty?.name || "the selected party"}. Receipts/payments can automatically clear oldest dues.</DialogDescription></DialogHeader>
          <form onSubmit={submitSettlement} className="space-y-4">
            <div><Label>Settlement type</Label><Select value={form.type} onValueChange={(value) => setForm((current) => ({ ...current, type: value }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{allowedSettlementTypes(partyType).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
            {form.type === "ADJUSTMENT" ? <div><Label>Signed balance impact</Label><Input type="number" step="0.01" value={form.adjustmentImpact} onChange={(event) => setForm((current) => ({ ...current, adjustmentImpact: event.target.value }))} placeholder="Positive increases due; negative reduces due" required /></div> : <div><Label>Amount</Label><Input type="number" min="0.01" step="0.01" value={form.amount} onChange={(event) => setForm((current) => ({ ...current, amount: event.target.value }))} required /></div>}
            {form.type !== "ADJUSTMENT" && <div><Label>Payment method</Label><Select value={form.paymentMethod} onValueChange={(value) => setForm((current) => ({ ...current, paymentMethod: value }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(options.paymentMethods || []).map((method) => <SelectItem key={method} value={method}>{transactionLabel(method)}</SelectItem>)}</SelectContent></Select></div>}
            <div className="grid gap-3 sm:grid-cols-2"><div><Label>Reference</Label><Input value={form.referenceNo} onChange={(event) => setForm((current) => ({ ...current, referenceNo: event.target.value }))} placeholder="Receipt / cheque / transaction" /></div><div><Label>Effective date</Label><Input type="date" value={form.effectiveAt} onChange={(event) => setForm((current) => ({ ...current, effectiveAt: event.target.value }))} /></div></div>
            {isAllocatableType && <label className="flex items-center gap-2 rounded-lg border p-3 text-sm dark:border-slate-800"><input type="checkbox" checked={form.autoAllocate} onChange={(event) => setForm((current) => ({ ...current, autoAllocate: event.target.checked }))} /><span>Automatically settle oldest outstanding invoices; keep any excess as advance.</span></label>}
            <div><Label>Note</Label><Textarea value={form.note} onChange={(event) => setForm((current) => ({ ...current, note: event.target.value }))} placeholder="Optional settlement note" /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setSettlementOpen(false)}>Cancel</Button><Button type="submit" disabled={saving || !canSettleLedger(partyType, form.type)}>{saving && <Loader2 className="animate-spin" />}Process Settlement</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

    </FinancePageShell>
  );
}
