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
import { getSuperAdminDashboard } from "@/services/superAdminService";
import { appToast } from "@/components/ui/AppToast";
import { Button } from "@/components/ui/button";
import { Loader2, RefreshCw } from "lucide-react";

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
    const [loading, setLoading] = useState(false);
    const requestSequence = useRef(0);

    const loadDashboard = useCallback(async () => {
        const requestId = ++requestSequence.current;
        try {
            setLoading(true);
            const data = await getSuperAdminDashboard();
            if (requestId === requestSequence.current) {
                setDashboardData({ ...emptyDashboard, ...(data || {}) });
            }
        } catch (error) {
            if (requestId !== requestSequence.current) return;
            console.error("Failed to load super admin dashboard", error);
            appToast.error(error?.response?.data?.message || "Failed to load super admin dashboard");
        } finally {
            if (requestId === requestSequence.current) setLoading(false);
        }
    }, []);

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
            <div className="w-full">
                <div className="flex justify-end">
                    <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" onClick={loadDashboard} disabled={loading}>
                        {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        Refresh
                    </Button>
                </div>
                <AdminHeader name="Super Admin" order={summary.salesToday ?? 0} />
            </div>

            <div className="flex-1">
                <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">Super Admin Dashboard</h1>
                <span className="text-slate-500">Monitor and control all system operations</span>
            </div>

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
