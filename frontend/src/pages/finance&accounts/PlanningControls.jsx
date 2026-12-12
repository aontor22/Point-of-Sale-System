import React, { useCallback, useEffect, useMemo, useState } from "react";
import { BadgeDollarSign, Boxes, Loader2, Plus, RefreshCw, WalletCards } from "lucide-react";
import { appToast } from "@/components/ui/AppToast";
import Button from "./FinanceGrantedButton";
import { useAdvancedFinanceAccess } from "./advancedFinanceAccess";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  accruePayrollAccounting,
  approveBudget,
  createBudget,
  createFixedAsset,
  depreciateFixedAsset,
  disposeFixedAsset,
  getBudgetVariance,
  getBudgets,
  getFixedAssets,
  getPayrollAccounting,
  payPayrollAccounting,
} from "@/services/accountingService";
import { getFinanceOperationsOptions } from "@/services/financeOperationsService";

const localDate = () => {
  const date = new Date();
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};

function PaymentTargetFields({ value, onChange, options, allowCredit = false }) {
  const methods = allowCredit ? ["BANK", "CASH", "CREDIT"] : ["BANK", "CASH"];
  return (
    <div className="space-y-2">
      <Select
        value={value.paymentMethod}
        onValueChange={(paymentMethod) => onChange({
          ...value,
          paymentMethod,
          bankAccountId: "",
          cashSessionId: "",
        })}
      >
        <SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>
          {methods.map((method) => <SelectItem key={method} value={method}>{method === "CREDIT" ? "Supplier Credit" : method === "BANK" ? "Bank" : "Cash"}</SelectItem>)}
        </SelectContent>
      </Select>
      {value.paymentMethod === "BANK" && (
        <Select value={value.bankAccountId || ""} onValueChange={(bankAccountId) => onChange({ ...value, bankAccountId })}>
          <SelectTrigger><SelectValue placeholder="Select bank account" /></SelectTrigger>
          <SelectContent>
            {(options.bankAccounts || []).map((account) => (
              <SelectItem key={account.id} value={account.id}>
                {account.accountName} — {account.bankName} ({account.accountNo})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
      {value.paymentMethod === "CASH" && (
        <Select value={value.cashSessionId || ""} onValueChange={(cashSessionId) => onChange({ ...value, cashSessionId })}>
          <SelectTrigger><SelectValue placeholder="Select open cash session" /></SelectTrigger>
          <SelectContent>
            {(options.openSessions || []).map((session) => (
              <SelectItem key={session.id} value={session.id}>
                {session.cashRegister?.name || "Cash Register"} — {new Date(session.openedAt).toLocaleString()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}

export default function PlanningControls({ accounts = [], formatMoney }) {
  const { can, verify, read } = useAdvancedFinanceAccess();
  const tabScopes = { assets: "finance.fixed-assets.view", budgets: "finance.budgets.view", payroll: "finance.payroll-accounting.view" };
  const [selectedTab, setTab] = useState("assets");
  const tab = can(tabScopes[selectedTab]) ? selectedTab : Object.keys(tabScopes).find(key => can(tabScopes[key]));
  const [loadError, setLoadError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [assets, setAssets] = useState({ items: [], summary: {} });
  const [budgets, setBudgets] = useState([]);
  const [variance, setVariance] = useState(null);
  const [payroll, setPayroll] = useState({ items: [], summary: {} });
  const [options, setOptions] = useState({ bankAccounts: [], openSessions: [] });

  const [assetForm, setAssetForm] = useState({
    assetNo: "",
    name: "",
    category: "Equipment",
    purchaseDate: localDate(),
    placedInServiceDate: localDate(),
    cost: "",
    salvageValue: "0",
    usefulLifeMonths: "60",
    paymentMethod: "BANK",
    bankAccountId: "",
    cashSessionId: "",
  });
  const [disposalForm, setDisposalForm] = useState({
    paymentMethod: "BANK",
    bankAccountId: "",
    cashSessionId: "",
  });
  const [payrollPayment, setPayrollPayment] = useState({
    paymentMethod: "BANK",
    bankAccountId: "",
    cashSessionId: "",
  });

  const year = new Date().getFullYear();
  const [budgetForm, setBudgetForm] = useState({
    name: `Budget ${year}`,
    fiscalYear: String(year),
    controlMode: "WARN",
    accountId: "",
    month: String(new Date().getMonth() + 1),
    amount: "",
  });
  const [lines, setLines] = useState([]);
  const budgetAccounts = useMemo(
    () => accounts.filter((account) => account.active && ["ASSET", "REVENUE", "EXPENSE"].includes(account.category)),
    [accounts],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [assetData, budgetData, payrollData, operationOptions] = await Promise.all([
        read("finance.fixed-assets.view", () => getFixedAssets({ limit: 100 }), { items: [], summary: {} }),
        read("finance.budgets.view", getBudgets, { items: [] }),
        read("finance.payroll-accounting.view", getPayrollAccounting, { items: [], summary: {} }),
        read(["finance.fixed-assets.create", "finance.fixed-assets.dispose", "finance.payroll-accounting.pay"], getFinanceOperationsOptions, {}),
      ]);
      verify(["finance.fixed-assets.view", "finance.budgets.view", "finance.payroll-accounting.view"]);
      setAssets(assetData);
      setBudgets(budgetData.items || []);
      setPayroll(payrollData);
      setOptions(operationOptions || { bankAccounts: [], openSessions: [] });
    } catch (error) {
      setLoadError(true);
      appToast.error(error?.response?.data?.message || "Failed to load Phase 13 data");
    } finally {
      setLoading(false);
    }
  }, [read, verify]);

  useEffect(() => { load(); }, [load]);

  const run = async (grant, operation, successMessage) => {
    setLoading(true);
    try {
      verify(grant);
      await operation();
      verify(grant);
      appToast.success(successMessage);
      await load();
    } catch (error) {
      appToast.error(error?.response?.data?.message || error.message || "Operation failed");
    } finally {
      setLoading(false);
    }
  };

  const addLine = () => {
    const account = budgetAccounts.find((item) => item.id === budgetForm.accountId);
    const amount = Number(budgetForm.amount);
    const month = Number(budgetForm.month);
    if (!account || amount < 0 || month < 1 || month > 12) {
      appToast.error("Select account, month and amount");
      return;
    }
    setLines((rows) => [
      ...rows.filter((item) => !(item.accountId === account.id && item.month === month)),
      { accountId: account.id, accountCode: account.code, accountName: account.name, month, amount },
    ]);
    setBudgetForm((current) => ({ ...current, amount: "" }));
  };

  const dispose = (asset) => {
    const raw = window.prompt(`Disposal proceeds for ${asset.assetNo}`, "0");
    if (raw === null) return;
    const proceeds = Number(raw);
    if (!Number.isFinite(proceeds) || proceeds < 0) {
      appToast.error("Disposal proceeds must be zero or greater");
      return;
    }
    run(
      "finance.fixed-assets.dispose",
      () => disposeFixedAsset(asset.id, {
        disposalDate: localDate(),
        proceeds,
        ...disposalForm,
      }),
      "Asset depreciated through disposal and disposed",
    );
  };

  if (loadError) return <div role="alert">Unable to load planning controls. <Button onClick={load}>Retry</Button></div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 rounded-xl border bg-white p-2">
        {[
          ["assets", "Fixed Assets", Boxes],
          ["budgets", "Budgets", BadgeDollarSign],
          ["payroll", "Payroll Accounting", WalletCards],
        ].filter(([key]) => can(tabScopes[key])).map(([key, label, _Icon]) => (
          <Button key={key} variant={tab === key ? "default" : "ghost"} onClick={() => setTab(key)}>
            <_Icon className="mr-2 h-4 w-4" />{label}
          </Button>
        ))}
        <Button className="ml-auto" variant="outline" onClick={load}>
          <RefreshCw className="mr-2 h-4 w-4" />Refresh
        </Button>
      </div>

      {loading && <div className="flex justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>}

      {tab === "assets" && (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            {[
              ["Asset Cost", assets.summary.totalCost],
              ["Accumulated Depreciation", assets.summary.accumulatedDepreciation],
              ["Carrying Value", assets.summary.carryingValue],
            ].map(([label, value]) => (
              <div key={label} className="rounded-xl border bg-white p-4">
                <p className="text-xs uppercase text-slate-500">{label}</p>
                <b className="text-xl">{formatMoney(value || 0)}</b>
              </div>
            ))}
          </div>
          <div className="grid gap-5 xl:grid-cols-[400px_1fr]">
            {can("finance.fixed-assets.create") && <section className="space-y-3 rounded-2xl border bg-white p-5">
              <h2 className="font-semibold">Acquire Fixed Asset</h2>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Asset No</Label><Input value={assetForm.assetNo} onChange={(event) => setAssetForm({ ...assetForm, assetNo: event.target.value })} /></div>
                <div><Label>Category</Label><Input value={assetForm.category} onChange={(event) => setAssetForm({ ...assetForm, category: event.target.value })} /></div>
              </div>
              <div><Label>Name</Label><Input value={assetForm.name} onChange={(event) => setAssetForm({ ...assetForm, name: event.target.value })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><Label>Purchase Date</Label><Input type="date" value={assetForm.purchaseDate} onChange={(event) => setAssetForm({ ...assetForm, purchaseDate: event.target.value, placedInServiceDate: event.target.value })} /></div>
                <div><Label>In Service</Label><Input type="date" value={assetForm.placedInServiceDate} onChange={(event) => setAssetForm({ ...assetForm, placedInServiceDate: event.target.value })} /></div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Input type="number" placeholder="Cost" value={assetForm.cost} onChange={(event) => setAssetForm({ ...assetForm, cost: event.target.value })} />
                <Input type="number" placeholder="Salvage" value={assetForm.salvageValue} onChange={(event) => setAssetForm({ ...assetForm, salvageValue: event.target.value })} />
                <Input type="number" placeholder="Life months" value={assetForm.usefulLifeMonths} onChange={(event) => setAssetForm({ ...assetForm, usefulLifeMonths: event.target.value })} />
              </div>
              <PaymentTargetFields value={assetForm} onChange={setAssetForm} options={options} allowCredit />
              <Button
                className="w-full" grant="finance.fixed-assets.create" can={can}
                onClick={() => run(
                  "finance.fixed-assets.create",
                  () => createFixedAsset({
                    ...assetForm,
                    cost: Number(assetForm.cost),
                    salvageValue: Number(assetForm.salvageValue),
                    usefulLifeMonths: Number(assetForm.usefulLifeMonths),
                  }),
                  "Asset created, paid and posted",
                )}
              >
                <Plus className="mr-2 h-4 w-4" />Create & Post
              </Button>
            </section>}

            <section className="overflow-hidden rounded-2xl border bg-white">
              <div className="space-y-2 border-b p-4">
                <Label>Disposal proceeds destination</Label>
                <PaymentTargetFields value={disposalForm} onChange={setDisposalForm} options={options} />
                <p className="text-xs text-slate-500">Disposal automatically posts all missing monthly depreciation through the disposal month.</p>
              </div>
              <Table>
                <TableHeader><TableRow><TableHead>Asset</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Cost</TableHead><TableHead className="text-right">Book Value</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                <TableBody>
                  {assets.items.map((asset) => (
                    <TableRow key={asset.id}>
                      <TableCell><b>{asset.assetNo} — {asset.name}</b><p className="text-xs text-slate-500">{asset.usefulLifeMonths} months</p></TableCell>
                      <TableCell>{asset.status}</TableCell>
                      <TableCell className="text-right">{formatMoney(asset.cost)}</TableCell>
                      <TableCell className="text-right">{formatMoney(asset.carryingValue)}</TableCell>
                      <TableCell>
                        <div className="flex justify-end gap-2">
                          {asset.status !== "DISPOSED" && <Button grant="finance.fixed-assets.depreciate" can={can} size="sm" variant="outline" onClick={() => run("finance.fixed-assets.depreciate", () => depreciateFixedAsset(asset.id, { periodDate: localDate() }), "Depreciation posted")}>Depreciate</Button>}
                          {asset.status !== "DISPOSED" && <Button size="sm" variant="destructive" grant="finance.fixed-assets.dispose" can={can} onClick={() => dispose(asset)}>Dispose</Button>}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </section>
          </div>
        </>
      )}

      {tab === "budgets" && (
        <div className="grid gap-5 xl:grid-cols-[420px_1fr]">
          {can("finance.budgets.create") && <section className="space-y-3 rounded-2xl border bg-white p-5">
            <h2 className="font-semibold">Create Annual Budget</h2>
            <div className="grid grid-cols-2 gap-2">
              <Input value={budgetForm.name} onChange={(event) => setBudgetForm({ ...budgetForm, name: event.target.value })} />
              <Input type="number" value={budgetForm.fiscalYear} onChange={(event) => setBudgetForm({ ...budgetForm, fiscalYear: event.target.value })} />
            </div>
            <Select value={budgetForm.controlMode} onValueChange={(controlMode) => setBudgetForm({ ...budgetForm, controlMode })}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent><SelectItem value="WARN">Warn only</SelectItem><SelectItem value="BLOCK">Block over-budget</SelectItem></SelectContent>
            </Select>
            <div className="grid grid-cols-[1fr_75px_100px] gap-2">
              <Select value={budgetForm.accountId} onValueChange={(accountId) => setBudgetForm({ ...budgetForm, accountId })}>
                <SelectTrigger><SelectValue placeholder="Account" /></SelectTrigger>
                <SelectContent>{budgetAccounts.map((account) => <SelectItem key={account.id} value={account.id}>{account.code} — {account.name}</SelectItem>)}</SelectContent>
              </Select>
              <Input type="number" value={budgetForm.month} onChange={(event) => setBudgetForm({ ...budgetForm, month: event.target.value })} />
              <Input type="number" placeholder="Amount" value={budgetForm.amount} onChange={(event) => setBudgetForm({ ...budgetForm, amount: event.target.value })} />
            </div>
            <Button variant="outline" onClick={addLine}>Add Line</Button>
            <div className="max-h-40 overflow-auto rounded border p-2 text-sm">
              {lines.map((item) => <div key={`${item.accountId}:${item.month}`} className="flex justify-between"><span>M{item.month} {item.accountCode} {item.accountName}</span><b>{formatMoney(item.amount)}</b></div>)}
            </div>
            <Button grant="finance.budgets.create" can={can} onClick={() => run("finance.budgets.create", () => {
              const fiscalYear = Number(budgetForm.fiscalYear);
              return createBudget({
                name: budgetForm.name,
                fiscalYear,
                startDate: `${fiscalYear}-01-01`,
                endDate: `${fiscalYear}-12-31`,
                controlMode: budgetForm.controlMode,
                lines: lines.map(({ accountCode, accountName, ...item }) => item),
              });
            }, "Budget created")}>Create Budget</Button>
          </section>}
          <section className="overflow-hidden rounded-2xl border bg-white">
            <Table>
              <TableHeader><TableRow><TableHead>Budget</TableHead><TableHead>Status</TableHead><TableHead>Mode</TableHead><TableHead className="text-right">Total</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {budgets.map((budget) => (
                  <TableRow key={budget.id}>
                    <TableCell><b>{budget.name}</b><p className="text-xs">{budget.lines.length} lines</p></TableCell>
                    <TableCell>{budget.status}</TableCell><TableCell>{budget.controlMode}</TableCell>
                    <TableCell className="text-right">{formatMoney(budget.lines.reduce((sum, item) => sum + Number(item.amount), 0))}</TableCell>
                    <TableCell><div className="flex justify-end gap-2">{budget.status === "DRAFT" && <Button grant="finance.budgets.approve" can={can} size="sm" onClick={() => run("finance.budgets.approve", () => approveBudget(budget.id), "Budget approved")}>Approve</Button>}{budget.status === "APPROVED" && <Button grant="finance.budgets.approve" can={can} size="sm" variant="outline" onClick={() => run("finance.budgets.approve", () => approveBudget(budget.id, true), "Budget locked")}>Lock</Button>}<Button size="sm" variant="outline" onClick={async () => { try { verify("finance.budgets.view"); const data = await getBudgetVariance(budget.id); verify("finance.budgets.view"); setVariance(data); } catch (error) { appToast.error(error.message); } }}>Variance</Button></div></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            {variance && <div className="grid grid-cols-4 gap-2 border-t p-4 text-sm"><span>Budget <b>{formatMoney(variance.summary.budget)}</b></span><span>Actual <b>{formatMoney(variance.summary.actual)}</b></span><span>Variance <b>{formatMoney(variance.summary.variance)}</b></span><span>Over <b>{variance.summary.overBudgetLines}</b></span></div>}
          </section>
        </div>
      )}

      {tab === "payroll" && (
        <>
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              ["Payrolls", payroll.summary.total],
              ["Unposted", payroll.summary.unposted],
              ["Accrued", payroll.summary.accrued],
              ["Paid", payroll.summary.paid],
            ].map(([label, value]) => <div key={label} className="rounded-xl border bg-white p-4"><p className="text-xs uppercase text-slate-500">{label}</p><b className="text-xl">{value || 0}</b></div>)}
          </div>
          <section className="overflow-hidden rounded-2xl border bg-white">
            <div className="space-y-2 border-b p-4">
              <Label>Payroll payment source</Label>
              <PaymentTargetFields value={payrollPayment} onChange={setPayrollPayment} options={options} />
            </div>
            <Table>
              <TableHeader><TableRow><TableHead>Employee</TableHead><TableHead>Month</TableHead><TableHead className="text-right">Net</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
              <TableBody>
                {payroll.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{item.employee?.fullName || item.employeeId}</TableCell>
                    <TableCell>{item.payrollMonth}</TableCell>
                    <TableCell className="text-right">{formatMoney(item.netSalary)}</TableCell>
                    <TableCell>{item.accountingStatus}</TableCell>
                    <TableCell><div className="flex justify-end gap-2">{item.accountingStatus === "UNPOSTED" && <Button grant="finance.payroll-accounting.accrue" can={can} size="sm" onClick={() => run("finance.payroll-accounting.accrue", () => accruePayrollAccounting(item.id, { entryDate: `${item.payrollMonth}-28` }), "Payroll accrued")}>Accrue</Button>}{item.accountingStatus === "ACCRUED" && <Button grant="finance.payroll-accounting.pay" can={can} size="sm" variant="outline" onClick={() => run("finance.payroll-accounting.pay", () => payPayrollAccounting(item.id, { paymentDate: localDate(), ...payrollPayment }), "Payroll paid and reconciled")}>Pay</Button>}</div></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </section>
        </>
      )}
    </div>
  );
}
