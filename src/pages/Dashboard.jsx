import AdminHeader from "@/components/ui/AdminHeader";
import AlertBar from "@/components/ui/AlertBar";
import OverallInformation from "@/components/view/OverallInformationView";
import StatsGrid from "@/components/ui/StatsGrid";
import SalesPurchaseCard from "@/components/ui/SalesPurchaseCard";
import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ProductsView from "@/components/view/ProductsView";
import Footer from "@/components/ui/Footer";
import CategoryView from "@/components/view/CategoryView";
import SalesStaticsCard from "@/components/ui/SalesStaticsCard";
import RecentTransactionsCard from "@/components/ui/RecentTransactionsCard";
import { getAdminDashboard } from "@/services/dashboardService";

const transactionRoutes = {
  Sale: "/sales/sales/online-orders",
  Purchase: "/purchases/purchases",
  Quotation: "/sales/quotation",
  Expenses: "/finance/expenses",
  Invoices: "/sales/invoice",
};

const Dashboard = () => {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState(currentYear);
  const [alertVisible, setAlertVisible] = useState(true);
  const [dashboardData, setDashboardData] = useState({});

  const loadDashboard = async () => {
    try {
      const data = await getAdminDashboard({ year });
      setDashboardData(data || {});
      setAlertVisible(Boolean(data?.header?.alert));
    } catch (error) {
      console.error("Failed to load admin dashboard", error);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [year]);

  const header = dashboardData.header || {};
  const products = dashboardData.products || {};
  const salesPurchase = dashboardData.salesPurchase || {};
  const insights = dashboardData.insights || {};
  const salesStatics = dashboardData.salesStatics || {};

  const handleRecentTransactionViewAll = (activeTab) => {
    navigate(transactionRoutes[activeTab] || "/sales/invoice");
  };

  return (
    <div className="space-y-6">
      <div className="w-full">
        <AdminHeader
          name={header.name || "Admin"}
          order={header.totalOrders || header.todayOrders || "200+"}
        />

        {alertVisible && header.alert && (
          <AlertBar
            product={header.alert.product}
            stockNote={header.alert.stockNote}
            onAddStock={() => navigate("/stock/manage")}
            onClose={() => setAlertVisible(false)}
          />
        )}
      </div>

      <StatsGrid stats={dashboardData.stats} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <OverallInformation data={dashboardData.overall} />
        </div>
        <div className="lg:col-span-2">
          <SalesPurchaseCard
            data={salesPurchase.data || []}
            totalPurchase={salesPurchase.totalPurchase}
            totalSales={salesPurchase.totalSales}
          />
        </div>
      </div>

      <div className="space-y-6">
        <ProductsView
          lowStock={products.lowStock || []}
          recentSales={products.recentSales || []}
          topSelling={products.topSelling || []}
          onLowStockViewAll={() => navigate("/products/low-stock")}
          onRecentSalesPeriod={loadDashboard}
          onTopSellingPeriod={loadDashboard}
        />
      </div>

      <div className="space-y-6">
        <CategoryView
          data={insights}
          onTopCustomersViewAll={() => navigate("/peoples/customers")}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SalesStaticsCard
          data={salesStatics.data || []}
          revenue={salesStatics.revenue}
          expense={salesStatics.expense}
          year={year}
          onYearChange={setYear}
        />
        <RecentTransactionsCard
          transactionsByTab={dashboardData.recentTransactions || {}}
          onViewAll={handleRecentTransactionViewAll}
        />
      </div>
      <Footer />
    </div>
  );
};

export default Dashboard;
