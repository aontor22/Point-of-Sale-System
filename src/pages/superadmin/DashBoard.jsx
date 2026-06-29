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

const DashBoard = () => {
    const [dashboardSummary, setDashboardSummary] = useState({ salesToday: "200+" })

    useEffect(() => {
        let isMounted = true

        const loadDashboard = async () => {
            try {
                const data = await getSuperAdminDashboard()
                if (isMounted) setDashboardSummary(data?.summary || {})
            } catch (error) {
                console.error("Failed to load super admin dashboard", error)
            }
        }

        loadDashboard()

        return () => {
            isMounted = false
        }
    }, [])

    return (
        <div className="space-y-6">
            <div className="w-full">
                <ProductsDate />
                <AdminHeader name="Super Admin" order={dashboardSummary.salesToday ?? "200+"} />
            </div>

            <div className="flex-1">
                <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">Super Admin Dashboard</h1>
                <span className="text-slate-500">Monitor and control all system operations</span>
            </div>

            <div className="space-y-4">
                <StatView />
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <RevenueOverviewCard />
                <SubscriptionPlansCard />
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
                <TransactionTrendsCard />
                <GrowthMetricsCard />
            </div>

            <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
                <RecentActivityCard />
                <SystemStatusCard />
            </div>

            <Footer />
        </div>
    )
}

export default DashBoard
