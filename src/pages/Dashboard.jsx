import AdminHeader from "@/components/ui/AdminHeader";
import AlertBar from "@/components/ui/AlertBar";
import OverallInformation from "@/components/view/OverallInformationView";
import StatsGrid from "@/components/ui/StatsGrid";
import SalesPurchaseCard from "@/components/ui/SalesPurchaseCard";
import React, { useEffect, useMemo, useState } from "react";
import ProductsView from "@/components/view/ProductsView";
import Footer from "@/components/ui/Footer";
import CategoryView from "@/components/view/CategoryView";
import SalesStaticsCard from "@/components/ui/SalesStaticsCard";
import RecentTransactionsCard from "@/components/ui/RecentTransactionsCard";
import { getAdminDashboard } from "@/services/dashboardService";

const Dashboard = () => {
  const [loading, setLoading] = useState(false);
  const [alertVisible, setAlertVisible] = useState(true);
  const [dashboardData, setDashboardData] = useState({
    adminName: "Admin",
    todayOrders: 0,
    statCards: [],
    lowStockAlert: null,
    lowStockProducts: [],
    recentSales: [],
    topSellingProducts: [],
  });

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const data = await getAdminDashboard();

      setDashboardData((prev) => ({
        ...prev,
        ...data,
        statCards: data.statCards || [],
        lowStockAlert: data.lowStockAlert || null,
        lowStockProducts: data.lowStockProducts || [],
        recentSales: data.recentSales || [],
        topSellingProducts: data.topSellingProducts || [],
      }));
    } catch (error) {
      console.error("Failed to load admin dashboard", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  const lowStockAlert = dashboardData.lowStockAlert;

  const showLowStockAlert = useMemo(() => {
    return alertVisible && lowStockAlert?.show;
  }, [alertVisible, lowStockAlert]);

  return (
    <div className="space-y-6">
      <div className="w-full">
        <AdminHeader
          name={dashboardData.adminName || "Admin"}
          order={dashboardData.todayOrders || 0}
        />

        {showLowStockAlert ? (
          <AlertBar
            product={lowStockAlert.productName || "Product"}
            stockNote={
              lowStockAlert.stockNote ||
              `is running Low, already below ${lowStockAlert.threshold || 0} Pcs.`
            }
            onAddStock={() => {
              window.location.href = "/stock/manage";
            }}
            onClose={() => setAlertVisible(false)}
          />
        ) : null}
      </div>

      <StatsGrid items={dashboardData.statCards} loading={loading} />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-1">
          <OverallInformation data={dashboardData.overallInformation} />
        </div>
        <div className="lg:col-span-2">
          <SalesPurchaseCard data={dashboardData.salesPurchase} />
        </div>
      </div>

      <div className="space-y-6">
        <ProductsView
          lowStock={dashboardData.lowStockProducts}
          recentSales={dashboardData.recentSales}
          topSelling={dashboardData.topSellingProducts}
        />
      </div>

      <div className="space-y-6">
        <CategoryView data={dashboardData.categoryStats} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <SalesStaticsCard data={dashboardData.salesStatics} />
        <RecentTransactionsCard transactionsByTab={dashboardData.recentTransactions} />
      </div>

      <Footer />
    </div>
  );
};

export default Dashboard;
