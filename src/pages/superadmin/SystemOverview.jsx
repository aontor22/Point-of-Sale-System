import React, { useEffect, useState } from "react";
import { Activity, Building2, Loader2, PackageCheck, RefreshCw } from "lucide-react";

import { appToast } from "@/components/ui/AppToast";
import Footer from "@/components/ui/Footer";
import ProductHeader from "@/components/ui/ProductHeader";
import StatExpenseCard from "@/components/ui/CardChange";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getSuperAdminOverview } from "@/services/superAdminService";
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

  const loadOverview = async () => {
    try {
      setLoading(true);
      const data = await getSuperAdminOverview();
      setCards(data?.cards || []);
      setModules(data?.modules || []);
      setSummary(data?.summary || {});
    } catch (error) {
      console.error("Failed to load system overview", error);
      appToast.error(error?.response?.data?.message || "Failed to load system overview");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOverview();
  }, []);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-[240px] flex-1">
          <ProductHeader
            title="System Overview"
            breadcrumbs={[
              { label: "Dashboard" },
              { label: "Super Admin" },
              { label: "System Overview", active: true },
            ]}
          />
        </div>
        <Button size="sm" variant="outline" className="ml-auto shrink-0 gap-2 dark:bg-slate-900" onClick={loadOverview} disabled={loading}>
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
          Refresh
        </Button>
      </div>

      <p className="text-sm text-slate-500">Monitor system health, usage summary and important module totals.</p>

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
