import React, { useCallback, useEffect, useState } from "react";
import { Activity, Building2, Loader2, PackageCheck } from "lucide-react";

import { appToast } from "@/components/ui/AppToast";
import Footer from "@/components/ui/Footer";
import ProductHeader from "@/components/ui/ProductHeader";
import StatExpenseCard from "@/components/ui/CardChange";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getSuperAdminOverview, getSuperAdminReports } from "@/services/superAdminService";
import AnalyticsFilterBar, { buildAnalyticsParams, DEFAULT_ANALYTICS_FILTERS } from "@/components/ui/superAdmin/AnalyticsFilterBar";
import { currency, formatDate, statusClass } from "./superAdminConfigs";
import { formatCurrencyBreakdown } from "@/utils/superAdminFormat";

const iconMap = {
  Companies: <Building2 className="h-6 w-6" />,
  Packages: <PackageCheck className="h-6 w-6" />,
  default: <Activity className="h-6 w-6" />,
};

const formatCardAmount = (card) => {
  if (card.type === "currency") return currency(card.value || 0, card.currency);
  return Number(card.value || 0).toLocaleString();
};

export default function SystemOverview() {
  const [loading, setLoading] = useState(false);
  const [cards, setCards] = useState([]);
  const [modules, setModules] = useState([]);
  const [summary, setSummary] = useState({});
  const [analytics, setAnalytics] = useState({});
  const [filters, setFilters] = useState(DEFAULT_ANALYTICS_FILTERS);
  const [availableCurrencies, setAvailableCurrencies] = useState(["USD", "BDT"]);

  const loadOverview = useCallback(async () => {
    if (filters.range === "custom" && (!filters.startDate || !filters.endDate)) return;
    try {
      setLoading(true);
      const [data, report] = await Promise.all([
        getSuperAdminOverview(),
        getSuperAdminReports(buildAnalyticsParams(filters)),
      ]);
      const reportSummary = report?.summary || {};
      setCards((data?.cards || []).map((card) => card.title === "SaaS Revenue" ? {
        ...card,
        value: reportSummary.revenue || 0,
        currency: reportSummary.currency || filters.currency,
        subtitle: `${reportSummary.transactions || 0} filtered transactions`,
      } : card));
      setModules(data?.modules || []);
      setSummary(data?.summary || {});
      setAnalytics(reportSummary);
      setAvailableCurrencies(report?.filters?.currencies || ["USD", "BDT"]);
    } catch (error) {
      console.error("Failed to load system overview", error);
      appToast.error(error?.response?.data?.message || "Failed to load system overview");
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    const timer = window.setTimeout(loadOverview, 250);
    return () => window.clearTimeout(timer);
  }, [loadOverview]);

  return (
    <div className="space-y-4">
      <ProductHeader
        title="System Overview"
        breadcrumbs={[
          { label: "Dashboard" },
          { label: "Super Admin" },
          { label: "System Overview", active: true },
        ]}
      />

      <p className="text-sm text-slate-500">Monitor system health, usage summary and important module totals.</p>

      <AnalyticsFilterBar
        value={filters}
        currencies={availableCurrencies}
        onChange={setFilters}
        onRefresh={loadOverview}
        loading={loading}
      />

      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
        {cards.map((card) => (
          <StatExpenseCard
            key={card.title}
            title={card.title}
            amount={formatCardAmount(card)}
            period={card.subtitle}
            tone={card.tone === "green" ? "emerald" : card.tone === "orange" ? "amber" : card.tone || "blue"}
            icon={iconMap[card.title] || iconMap.default}
          />
        ))}
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">Filtered SaaS Revenue</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{currency(analytics.revenue || 0, analytics.currency || filters.currency)}</h3>
          <p className="mt-1 text-xs text-slate-500">Growth: {Number(analytics.revenueGrowth || 0).toFixed(1)}%</p>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">Filtered Transactions</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{Number(analytics.transactions || 0).toLocaleString()}</h3>
          <p className="mt-1 text-xs text-slate-500">Failed: {analytics.failed || 0} · Refunded: {analytics.refunded || 0}</p>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">New Companies</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{Number(analytics.companies?.newCompanies || 0).toLocaleString()}</h3>
          <p className="mt-1 text-xs text-slate-500">Period growth: {Number(analytics.companies?.growth || 0).toFixed(1)}%</p>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">Renewal Due</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{Number(analytics.subscriptions?.renewalDue || 0).toLocaleString()}</h3>
          <p className="mt-1 text-xs text-slate-500">Grace: {analytics.subscriptions?.grace || 0} · Expired: {analytics.subscriptions?.expired || 0}</p>
        </div>
      </div>

      {Array.isArray(summary.subscriptionRevenueByCurrency) && summary.subscriptionRevenueByCurrency.length > 1 && (
        <p className="text-sm text-slate-500">
          SaaS revenue by currency: {formatCurrencyBreakdown(summary.subscriptionRevenueByCurrency, summary.subscriptionRevenueCurrency)}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-4">
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">Sales Revenue</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{currency(summary.totalSales || 0)}</h3>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">Purchase Amount</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{currency(summary.totalPurchase || 0)}</h3>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">Sales Due</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{currency(summary.saleDue || 0)}</h3>
        </div>
        <div className="rounded-lg border bg-white p-4 shadow-sm dark:bg-slate-900">
          <p className="text-sm text-slate-500">Purchase Due</p>
          <h3 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{currency(summary.purchaseDue || 0)}</h3>
        </div>
      </div>

      <div className="rounded-md border bg-white shadow-sm dark:bg-slate-900">
        <div className="border-b p-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">Module Status</h3>
          <p className="text-sm text-slate-500">Live summary from current system data.</p>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-200 dark:bg-slate-800">
                <TableHead>Module</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Active</TableHead>
                <TableHead>Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Last Checked</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center">
                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading overview...
                    </div>
                  </TableCell>
                </TableRow>
              ) : modules.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="h-24 text-center text-muted-foreground">No module data found</TableCell>
                </TableRow>
              ) : (
                modules.map((module) => (
                  <TableRow key={module.id}>
                    <TableCell className="font-medium">{module.module}</TableCell>
                    <TableCell>{Number(module.total || 0).toLocaleString()}</TableCell>
                    <TableCell>{Number(module.active || 0).toLocaleString()}</TableCell>
                    <TableCell>{module.amount !== undefined ? currency(module.amount, module.currency) : "-"}</TableCell>
                    <TableCell>
                      <span className={`inline-flex min-w-20 justify-center rounded-full px-3 py-1 text-xs font-medium ${statusClass(module.status)}`}>
                        {module.status}
                      </span>
                    </TableCell>
                    <TableCell>{formatDate(module.lastChecked)}</TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <Footer />
    </div>
  );
}
