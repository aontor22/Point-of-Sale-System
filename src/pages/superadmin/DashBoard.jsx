import AdminHeader from "@/components/ui/AdminHeader";
import Footer from "@/components/ui/Footer";
import { RevenueOverviewCard } from "@/components/ui/superAdmin/Dashboard/RevenueOverviewCard";
import { SubscriptionPlansCard } from "@/components/ui/superAdmin/Dashboard/SubscriptionPlansCard";
import { GrowthMetricsCard } from "@/components/ui/superAdmin/Dashboard/GrowthMetricsCard";
import { RecentActivityCard } from "@/components/ui/superAdmin/Dashboard/RecentActivityCard";
import { SystemStatusCard } from "@/components/ui/superAdmin/Dashboard/SystemStatusCard";
import { TransactionTrendsCard } from "@/components/ui/superAdmin/Dashboard/TransactionTrendsCard";
import StatView from "@/components/view/superStatView";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { getSuperAdminDashboard, getSuperAdminReports } from "@/services/superAdminService";
import AnalyticsFilterBar, { buildAnalyticsParams, DEFAULT_ANALYTICS_FILTERS } from "@/components/ui/superAdmin/AnalyticsFilterBar";
import { appToast } from "@/components/ui/AppToast";

const emptyDashboard = {
    summary: {},
    revenueOverview: [],
    subscriptionPlans: [],
    transactionTrends: [],
    growthMetrics: [],
    recentActivity: [],
    systemStatus: [],
    revenueCurrency: "USD",
};

const DashBoard = () => {
    const [dashboardData, setDashboardData] = useState(emptyDashboard);
    const [filters, setFilters] = useState(DEFAULT_ANALYTICS_FILTERS);
    const [availableCurrencies, setAvailableCurrencies] = useState(["USD", "BDT"]);
    const [loading, setLoading] = useState(false);
    const requestSequence = useRef(0);

    const loadDashboard = useCallback(async () => {
        if (filters.range === "custom" && (!filters.startDate || !filters.endDate)) return;
        const requestId = ++requestSequence.current;
        try {
            setLoading(true);
            const [dashboard, analytics] = await Promise.all([
                getSuperAdminDashboard(),
                getSuperAdminReports(buildAnalyticsParams(filters)),
            ]);
            if (requestId === requestSequence.current) {
                const analyticsSummary = analytics?.summary || {};
                const companySummary = analyticsSummary.companies || {};
                const subscriptionSummary = analyticsSummary.subscriptions || {};
                const revenueTrend = analytics?.revenueTrend || [];
                const growthMetrics = revenueTrend.map((item, index) => ({
                    month: item.label,
                    companies: Number(analytics?.companyGrowth?.[index]?.companies || 0),
                    subscriptions: Number(analytics?.subscriptionTrend?.[index]?.subscriptions || 0),
                }));
                setAvailableCurrencies(analytics?.filters?.currencies || ["USD", "BDT"]);
                setDashboardData({
                    ...emptyDashboard,
                    ...(dashboard || {}),
                    summary: {
                        ...(dashboard?.summary || {}),
                        companies: companySummary.total ?? dashboard?.summary?.companies ?? 0,
                        activeCompanies: companySummary.active ?? dashboard?.summary?.activeCompanies ?? 0,
                        subscriptions: subscriptionSummary.total ?? dashboard?.summary?.subscriptions ?? 0,
                        activeSubscriptions: (subscriptionSummary.active || 0) + (subscriptionSummary.grace || 0),
                        subscriptionRevenue: analyticsSummary.revenue || 0,
                        monthlyRevenue: analyticsSummary.revenue || 0,
                        revenueCurrency: analyticsSummary.currency || filters.currency,
                        revenueByCurrency: [{
                            currency: analyticsSummary.currency || filters.currency,
                            amount: analyticsSummary.revenue || 0,
                            count: analyticsSummary.transactions || 0,
                        }],
                    },
                    revenueOverview: revenueTrend.map((item) => ({ month: item.label, revenue: item.revenue })),
                    revenueCurrency: analyticsSummary.currency || filters.currency,
                    subscriptionPlans: (analytics?.topPackages || []).map((item) => ({ name: item.name, value: item.companies })),
                    transactionTrends: revenueTrend.slice(-7).map((item) => ({ day: item.label, value: item.transactions, amount: item.revenue })),
                    growthMetrics,
                });
            }
        } catch (error) {
            if (requestId !== requestSequence.current) return;
            console.error("Failed to load super admin dashboard", error);
            appToast.error(error?.response?.data?.message || "Failed to load super admin dashboard");
        } finally {
            if (requestId === requestSequence.current) setLoading(false);
        }
    }, [filters]);

    useEffect(() => {
        loadDashboard();
        return () => {
            requestSequence.current += 1;
        };
    }, [loadDashboard]);

    const summary = dashboardData.summary || {};
    const revenueCurrency = dashboardData.revenueCurrency || summary.revenueCurrency || "USD";

    return (
        <div className="space-y-6">
            <AdminHeader name="Super Admin" order={summary.salesToday ?? 0} />

            <div className="flex-1">
                <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">Super Admin Dashboard</h1>
                <span className="text-slate-500">Monitor and control all system operations</span>
            </div>

            <AnalyticsFilterBar
                value={filters}
                currencies={availableCurrencies}
                onChange={setFilters}
                onRefresh={loadDashboard}
                loading={loading}
            />

            <StatView summary={summary} />

            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <RevenueOverviewCard data={dashboardData.revenueOverview} currencyCode={revenueCurrency} />
                <SubscriptionPlansCard data={dashboardData.subscriptionPlans} />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <TransactionTrendsCard data={dashboardData.transactionTrends} />
                <GrowthMetricsCard data={dashboardData.growthMetrics} />
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <RecentActivityCard activities={dashboardData.recentActivity} />
                <SystemStatusCard services={dashboardData.systemStatus} />
            </div>

            <Footer />
        </div>
    );
};

export default DashBoard;
