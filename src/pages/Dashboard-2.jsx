import AdminHeader from "@/components/ui/AdminHeader";
import WelcomeBanner from "../components/ui/WelcomeBanner";
import { useEffect, useState } from "react";
import Footer from "@/components/ui/Footer";
import StatsRow from "@/components/ui/StatsRow";
import RecentTransactionsPanel from "@/components/ui/RecentTransactionsPanel";
import RecentlyRegisteredPanel from "@/components/ui/RecentlyRegisteredPanel";
import RecentPlanExpiredPanel from "@/components/ui/RecentPlanExpiredPanel";
import { getAdminDashboard2 } from "@/services/dashboardService";

export default function Dashboard2() {
  const [tab, setTab] = useState("companies");
  const [loading, setLoading] = useState(false);
  const [dashboard, setDashboard] = useState({
    welcome: {
      name: "Udoy",
      newCompanies: 0,
    },
    stats: {},
    recentTransactions: [],
    recentlyRegistered: [],
    recentPlanExpired: [],
    summary: {
      totalOrders: 0,
    },
  });

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const data = await getAdminDashboard2({ tab });

      setDashboard({
        welcome: data.welcome || { name: "Udoy", newCompanies: 0 },
        stats: data.stats || {},
        recentTransactions: data.recentTransactions || [],
        recentlyRegistered: data.recentlyRegistered || [],
        recentPlanExpired: data.recentPlanExpired || [],
        summary: data.summary || { totalOrders: 0 },
      });
    } catch (error) {
      console.error("Failed to load admin dashboard 2", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [tab]);

  return (
    <div className="space-y-6">
      <AdminHeader
        name={dashboard.welcome?.name || "User"}
        order={dashboard.summary?.totalOrders || 0}
      />

      <WelcomeBanner
        name={dashboard.welcome?.name || "User"}
        newCompanies={dashboard.welcome?.newCompanies || 0}
        active={tab}
        onChange={setTab}
      />

      <div className="space-y-4">
        <StatsRow stats={dashboard.stats} loading={loading} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <RecentTransactionsPanel
          items={dashboard.recentTransactions}
          loading={loading}
        />
        <RecentlyRegisteredPanel
          items={dashboard.recentlyRegistered}
          loading={loading}
        />
        <RecentPlanExpiredPanel
          items={dashboard.recentPlanExpired}
          loading={loading}
        />
      </div>

      <Footer />
    </div>
  );
}
