import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Building2,
  CreditCard,
  Download,
  Loader2,
  Printer,
  RefreshCw,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import AnalyticsFilterBar, {
  buildAnalyticsParams,
  DEFAULT_ANALYTICS_FILTERS,
} from "@/components/ui/superAdmin/AnalyticsFilterBar";
import { appToast } from "@/components/ui/AppToast";
import Footer from "@/components/ui/Footer";
import ProductHeader from "@/components/ui/ProductHeader";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  exportSuperAdminReportCsv,
  getSuperAdminCompanyReport,
  getSuperAdminReports,
} from "@/services/superAdminService";
import { formatSuperAdminCurrency } from "@/utils/superAdminFormat";
import { formatDate, statusClass } from "./superAdminConfigs";

const emptyReport = {
  filters: { ...DEFAULT_ANALYTICS_FILTERS, currencies: ["USD", "BDT"] },
  summary: { companies: {}, subscriptions: {} },
  revenueTrend: [],
  companyGrowth: [],
  subscriptionTrend: [],
  topPackages: [],
  topCompanies: [],
  alerts: { expiringSubscriptions: [], renewalDue: [], failedPayments: [] },
};

const metricCard = (title, value, subtitle, icon) => ({ title, value, subtitle, icon });

const GrowthBadge = ({ value = 0 }) => {
  const number = Number(value || 0);
  const className = number > 0 ? "text-emerald-600" : number < 0 ? "text-red-600" : "text-slate-500";
  return <span className={`text-xs font-medium ${className}`}>{number > 0 ? "+" : ""}{number.toFixed(1)}%</span>;
};

export default function Reports() {
  const [filters, setFilters] = useState(DEFAULT_ANALYTICS_FILTERS);
  const [report, setReport] = useState(emptyReport);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState("");
  const [companyHistory, setCompanyHistory] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const requestSequence = useRef(0);

  const params = useMemo(() => buildAnalyticsParams(filters), [filters]);

  const loadReport = useCallback(async () => {
    if (filters.range === "custom" && (!filters.startDate || !filters.endDate)) return;
    const requestId = ++requestSequence.current;
    try {
      setLoading(true);
      const data = await getSuperAdminReports(params);
      if (requestId !== requestSequence.current) return;
      setReport({ ...emptyReport, ...(data || {}) });
      if (data?.filters?.currency && data.filters.currency !== filters.currency) {
        setFilters((previous) => ({ ...previous, currency: data.filters.currency }));
      }
    } catch (error) {
      if (requestId !== requestSequence.current) return;
      console.error("Failed to load super admin reports", error);
      appToast.error(error?.response?.data?.message || "Failed to load analytics report");
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [filters.currency, filters.endDate, filters.range, filters.startDate, params]);

  useEffect(() => {
    const timer = window.setTimeout(loadReport, 250);
    return () => {
      window.clearTimeout(timer);
      requestSequence.current += 1;
    };
  }, [loadReport]);

  const handleExport = async (type) => {
    try {
      setExporting(type);
      const { blob, fileName } = await exportSuperAdminReportCsv({ ...params, type });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      appToast.success("CSV export downloaded");
    } catch (error) {
      console.error("Report export failed", error);
      appToast.error(error?.response?.data?.message || "Failed to export report");
    } finally {
      setExporting("");
    }
  };

  const handleCompanyHistory = async (companyId) => {
    try {
      setHistoryLoading(true);
      const data = await getSuperAdminCompanyReport(companyId, params);
      setCompanyHistory(data || null);
    } catch (error) {
      console.error("Company history failed", error);
      appToast.error(error?.response?.data?.message || "Failed to load company history");
    } finally {
      setHistoryLoading(false);
    }
  };

  const summary = report.summary || {};
  const companySummary = summary.companies || {};
  const subscriptionSummary = summary.subscriptions || {};
  const currency = summary.currency || filters.currency || "USD";
  const revenueTrend = report.revenueTrend || [];
  const growthTrend = revenueTrend.map((item, index) => ({
    label: item.label,
    companies: Number(report.companyGrowth?.[index]?.companies || 0),
    subscriptions: Number(report.subscriptionTrend?.[index]?.subscriptions || 0),
  }));

  const cards = [
    metricCard("Revenue", formatSuperAdminCurrency(summary.revenue || 0, currency), <GrowthBadge value={summary.revenueGrowth} />, <TrendingUp className="h-5 w-5" />),
    metricCard("Transactions", Number(summary.transactions || 0).toLocaleString(), <GrowthBadge value={summary.transactionGrowth} />, <CreditCard className="h-5 w-5" />),
    metricCard("Companies", Number(companySummary.total || 0).toLocaleString(), `${companySummary.active || 0} active · ${companySummary.suspended || 0} suspended`, <Building2 className="h-5 w-5" />),
    metricCard("Subscription Alerts", Number((subscriptionSummary.renewalDue || 0) + (report.alerts?.expiringSubscriptions?.length || 0)).toLocaleString(), `${subscriptionSummary.active || 0} active · ${subscriptionSummary.grace || 0} grace`, <AlertTriangle className="h-5 w-5" />),
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start gap-3 print:hidden">
        <div className="min-w-[240px] flex-1">
          <ProductHeader
            title="Analytics & Reports"
            breadcrumbs={[
              { label: "Dashboard" },
              { label: "Super Admin" },
              { label: "Analytics & Reports", active: true },
            ]}
          />
        </div>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => window.print()}>
          <Printer className="h-4 w-4" /> Print
        </Button>
      </div>

      <AnalyticsFilterBar
        value={filters}
        currencies={report.filters?.currencies || ["USD", "BDT"]}
        onChange={setFilters}
        onRefresh={loadReport}
        loading={loading}
        className="print:hidden"
      />

      <div className="flex flex-wrap gap-2 print:hidden">
        {["transactions", "companies", "failed-payments", "renewal-due"].map((type) => (
          <Button key={type} variant="outline" size="sm" className="gap-2" onClick={() => handleExport(type)} disabled={Boolean(exporting)}>
            {exporting === type ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {type.replace(/-/g, " ")}
          </Button>
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => (
          <Card key={card.title}>
            <CardContent className="flex items-start justify-between p-5">
              <div>
                <p className="text-sm text-slate-500">{card.title}</p>
                <div className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{loading ? "..." : card.value}</div>
                <div className="mt-1 text-xs text-slate-500">{card.subtitle}</div>
              </div>
              <div className="rounded-lg bg-slate-100 p-2 text-slate-700 dark:bg-slate-800 dark:text-slate-200">{card.icon}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Revenue & Transactions</CardTitle></CardHeader>
          <CardContent className="h-80">
            {loading ? <div className="flex h-full items-center justify-center"><Loader2 className="h-5 w-5 animate-spin" /></div> : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={revenueTrend}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="label" />
                  <YAxis yAxisId="left" />
                  <YAxis yAxisId="right" orientation="right" allowDecimals={false} />
                  <Tooltip formatter={(value, name) => name === "Revenue" ? formatSuperAdminCurrency(value, currency) : value} />
                  <Legend />
                  <Line yAxisId="left" type="monotone" dataKey="revenue" name="Revenue" stroke="#2563eb" strokeWidth={2} dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="transactions" name="Transactions" stroke="#7c3aed" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Company & Subscription Growth</CardTitle></CardHeader>
          <CardContent className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={growthTrend}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="label" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Legend />
                <Bar dataKey="companies" name="Companies" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="subscriptions" name="Subscriptions" fill="#f59e0b" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card>
          <CardHeader><CardTitle className="text-base">Top Packages</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Package</TableHead><TableHead>Companies</TableHead><TableHead>Transactions</TableHead><TableHead className="text-right">Revenue</TableHead></TableRow></TableHeader>
              <TableBody>
                {(report.topPackages || []).length ? report.topPackages.map((row) => (
                  <TableRow key={row.name}><TableCell className="font-medium">{row.name}</TableCell><TableCell>{row.companies}</TableCell><TableCell>{row.transactions}</TableCell><TableCell className="text-right">{formatSuperAdminCurrency(row.revenue, row.currency)}</TableCell></TableRow>
                )) : <TableRow><TableCell colSpan={4} className="h-20 text-center text-slate-500">No package data</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle className="text-base">Top Companies</CardTitle></CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Company</TableHead><TableHead>Status</TableHead><TableHead>Transactions</TableHead><TableHead className="text-right">Revenue</TableHead><TableHead className="print:hidden">History</TableHead></TableRow></TableHeader>
              <TableBody>
                {(report.topCompanies || []).length ? report.topCompanies.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell><div className="font-medium">{row.name}</div><div className="text-xs text-slate-500">{row.email || "-"}</div></TableCell>
                    <TableCell><span className={`rounded-full px-2 py-1 text-xs ${statusClass(row.status)}`}>{row.status}</span></TableCell>
                    <TableCell>{row.transactions}</TableCell>
                    <TableCell className="text-right">{formatSuperAdminCurrency(row.revenue, row.currency)}</TableCell>
                    <TableCell className="print:hidden"><Button variant="ghost" size="sm" onClick={() => handleCompanyHistory(row.id)} disabled={historyLoading}>{historyLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : "View"}</Button></TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={5} className="h-20 text-center text-slate-500">No company revenue data</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-3">
        {[
          ["Expiring in 30 days", report.alerts?.expiringSubscriptions || [], "expiryDate"],
          ["Renewal Due", report.alerts?.renewalDue || [], "expiryDate"],
          ["Failed Payments", report.alerts?.failedPayments || [], "purchaseDate"],
        ].map(([title, rows, dateKey]) => (
          <Card key={title}>
            <CardHeader><CardTitle className="text-base">{title} ({rows.length})</CardTitle></CardHeader>
            <CardContent className="max-h-80 overflow-auto p-0">
              <Table>
                <TableHeader><TableRow><TableHead>Company</TableHead><TableHead>Package</TableHead><TableHead>Date</TableHead></TableRow></TableHeader>
                <TableBody>
                  {rows.length ? rows.map((row) => (
                    <TableRow key={row.id}><TableCell className="font-medium">{row.companyName}</TableCell><TableCell>{row.packageName}</TableCell><TableCell>{formatDate(row[dateKey])}</TableCell></TableRow>
                  )) : <TableRow><TableCell colSpan={3} className="h-20 text-center text-slate-500">No alerts</TableCell></TableRow>}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        ))}
      </div>

      {companyHistory && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle className="text-base">{companyHistory.company?.name} — payment & subscription history</CardTitle>
              <p className="mt-1 text-xs text-slate-500">Filtered to the current report period. Historical records are preserved.</p>
            </div>
            <Button variant="ghost" size="sm" className="print:hidden" onClick={() => setCompanyHistory(null)}>Close</Button>
          </CardHeader>
          <CardContent className="overflow-x-auto p-0">
            <Table>
              <TableHeader><TableRow><TableHead>Transaction</TableHead><TableHead>Package</TableHead><TableHead>Payment</TableHead><TableHead>Lifecycle</TableHead><TableHead>Amount</TableHead><TableHead>Purchase</TableHead><TableHead>Expiry</TableHead></TableRow></TableHeader>
              <TableBody>
                {(companyHistory.transactions || []).length ? companyHistory.transactions.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.transactionNo}{row.isCurrent ? <span className="ml-2 text-xs text-blue-600">Current</span> : null}</TableCell>
                    <TableCell>{row.packageName}</TableCell>
                    <TableCell>{row.paymentStatus}</TableCell>
                    <TableCell>{row.lifecycleStatus}</TableCell>
                    <TableCell>{formatSuperAdminCurrency(row.amount, row.currency)}</TableCell>
                    <TableCell>{formatDate(row.purchaseDate)}</TableCell>
                    <TableCell>{formatDate(row.expiryDate)}</TableCell>
                  </TableRow>
                )) : <TableRow><TableCell colSpan={7} className="h-20 text-center text-slate-500">No history in this period</TableCell></TableRow>}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}

      <div className="rounded-lg border bg-white p-4 text-sm text-slate-600 dark:bg-slate-900 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
          <span><strong>Paid:</strong> {summary.paid || 0}</span>
          <span><strong>Pending:</strong> {summary.pending || 0}</span>
          <span><strong>Failed:</strong> {summary.failed || 0}</span>
          <span><strong>Refunded:</strong> {summary.refunded || 0}</span>
          <span><strong>Trial:</strong> {subscriptionSummary.trial || 0}</span>
          <span><strong>Grace:</strong> {subscriptionSummary.grace || 0}</span>
          <span><strong>Expired:</strong> {subscriptionSummary.expired || 0}</span>
          <span><strong>Cancelled:</strong> {subscriptionSummary.cancelled || 0}</span>
          <span><strong>Archived companies:</strong> {companySummary.archived || 0}</span>
          <Button variant="ghost" size="sm" className="ml-auto gap-2 print:hidden" onClick={loadReport} disabled={loading}><RefreshCw className="h-4 w-4" />Reload</Button>
        </div>
      </div>

      <Footer />
    </div>
  );
}
