import AdminHeader from "@/components/ui/AdminHeader";
import WelcomeBanner from "../components/ui/WelcomeBanner";
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Footer from "@/components/ui/Footer";
import StatsRow from "@/components/ui/StatsRow";
import RecentTransactionsPanel from "@/components/ui/RecentTransactionsPanel";
import RecentlyRegisteredPanel from "@/components/ui/RecentlyRegisteredPanel";
import RecentPlanExpiredPanel from "@/components/ui/RecentPlanExpiredPanel";
import {
  getAdminDashboard2,
  sendAdminDashboardReminder,
} from "@/services/dashboardService";
import { useDashboardAutoRefresh } from "@/hooks/useDashboardAutoRefresh";

export default function Dashboard2() {
  const navigate = useNavigate();

  const [tab, setTab] = useState("companies");
  const [loading, setLoading] = useState(false);
  const [reminderLoadingId, setReminderLoadingId] = useState(null);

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

  const loadDashboard = useCallback(async () => {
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
  }, [tab]);

  useDashboardAutoRefresh(loadDashboard);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleTabChange = (value) => {
    setTab(value);
  };

  const handleReminder = async (company) => {
    if (!company?.id) return;

    try {
      setReminderLoadingId(company.id);
      await sendAdminDashboardReminder(company.id);
      alert(`Reminder sent to ${company.name || "company"}`);
    } catch (error) {
      console.error("Failed to send reminder", error);
      alert(error?.response?.data?.message || "Failed to send reminder");
    } finally {
      setReminderLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        name={dashboard.welcome?.name || "User"}
        order={dashboard.summary?.totalOrders || 0}
      />

      <WelcomeBanner
        name={dashboard.welcome?.name || "User"}
        newCompanies={dashboard.welcome?.newCompanies ?? dashboard.welcome?.newCompaniesToday ?? 0}
        active={tab}
        onChange={handleTabChange}
      />

      <div className="space-y-4">
        <StatsRow stats={dashboard.stats} loading={loading} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <RecentTransactionsPanel
          items={dashboard.recentTransactions}
          loading={loading}
          onViewAll={() => navigate("/sales/invoice")}
        />

        <RecentlyRegisteredPanel
          items={dashboard.recentlyRegistered}
          loading={loading}
          onViewAll={() => navigate("/super-admin/companies")}
        />

        <RecentPlanExpiredPanel
          items={dashboard.recentPlanExpired}
          loading={loading}
          reminderLoadingId={reminderLoadingId}
          onViewAll={() => navigate("/super-admin/subscriptions")}
          onSendReminder={handleReminder}
        />
      </div>

      <Footer />
    </div>
  );
}
