import AdminHeader from '@/components/ui/AdminHeader'
import Footer from '@/components/ui/Footer'
import ProductsDate from '@/components/ui/ProductsDate'
import { RevenueOverviewCard } from '@/components/ui/superAdmin/Dashboard/RevenueOverviewCard'
import { SubscriptionPlansCard } from '@/components/ui/superAdmin/Dashboard/SubscriptionPlansCard'
import { GrowthMetricsCard } from '@/components/ui/superAdmin/Dashboard/GrowthMetricsCard'
import { RecentActivityCard } from '@/components/ui/superAdmin/Dashboard/RecentActivityCard'
import { SystemStatusCard } from '@/components/ui/superAdmin/Dashboard/SystemStatusCard'
import { TransactionTrendsCard } from '@/components/ui/superAdmin/Dashboard/TransactionTrendsCard'
import StatView from '@/components/view/superStatView'
import React, { useEffect, useState } from 'react'
import { getSuperAdminDashboard } from '@/services/superAdminService'
import { appToast } from '@/components/ui/AppToast'

const emptyDashboard = {
    summary: {},
    revenueOverview: [],
    subscriptionPlans: [],
    transactionTrends: [],
    growthMetrics: [],
    recentActivity: [],
    systemStatus: [],
}

const DashBoard = () => {
    const [dashboardData, setDashboardData] = useState(emptyDashboard)

    useEffect(() => {
        let isMounted = true

        const loadDashboard = async () => {
            try {
                const data = await getSuperAdminDashboard()
                if (isMounted) setDashboardData({ ...emptyDashboard, ...(data || {}) })
            } catch (error) {
                console.error("Failed to load super admin dashboard", error)
                appToast.error(error?.response?.data?.message || "Failed to load super admin dashboard")
            }
        }

        loadDashboard()

        return () => {
            isMounted = false
        }
    }, [])

    const summary = dashboardData.summary || {}

    return (
        <div className="space-y-6">
            <div className="w-full">
                <ProductsDate />
                <AdminHeader name="Super Admin" order={summary.salesToday ?? 0} />
            </div>

            <div className="flex-1">
                <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">Super Admin Dashboard</h1>
                <span className="text-slate-500">Monitor and control all system operations</span>
            </div>

            <div className="space-y-4">
                <StatView summary={summary} />
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <RevenueOverviewCard data={dashboardData.revenueOverview} />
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
    )
}

export default DashBoard
