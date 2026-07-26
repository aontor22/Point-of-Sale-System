import AdminHeader from "@/components/ui/AdminHeader";
import AlertBar from "@/components/ui/AlertBar";
import OverallInformation from "@/components/view/OverallInformationView";
import StatsGrid from "@/components/ui/StatsGrid";
import SalesPurchaseCard from "@/components/ui/SalesPurchaseCard";
import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import ProductsView from "@/components/view/ProductsView";
import Footer from "@/components/ui/Footer";
import CategoryView from "@/components/view/CategoryView";
import SalesStaticsCard from "@/components/ui/SalesStaticsCard";
import RecentTransactionsCard from "@/components/ui/RecentTransactionsCard";
import { getAdminDashboard } from "@/services/dashboardService";
import ProductsDate from "@/components/ui/ProductsDate";
import { useDashboardAutoRefresh } from "@/hooks/useDashboardAutoRefresh";

const transactionRoutes = {
  Sale: "/sales/sales/online-orders",
  Purchase: "/purchases/purchases",
  Quotation: "/sales/quotation",
  Expenses: "/finance/expenses",
  Invoices: "/sales/invoice",
};

const statsRoutes = {
  salesBalance: "/sales/invoice",
  salesReturn: "/sales/sales-return",
  salesPayment: "/sales/invoice",
  purchaseReturn: "/purchases/purchases-return",
};

const formatDateParam = (date) => {
  if (!date) return undefined;

  const yearValue = date.getFullYear();
  const monthValue = String(date.getMonth() + 1).padStart(2, "0");
  const dayValue = String(date.getDate()).padStart(2, "0");

  return `${yearValue}-${monthValue}-${dayValue}`;
};

const Dashboard = () => {
  const navigate = useNavigate();
  const currentYear = new Date().getFullYear();

  const [year, setYear] = useState(currentYear);
  const [salesPurchaseRange, setSalesPurchaseRange] = useState("1Y");
  const [customerRange, setCustomerRange] = useState("today");
  const [recentSalesRange, setRecentSalesRange] = useState("today");
  const [topSellingRange, setTopSellingRange] = useState("today");
  const [categoryRange, setCategoryRange] = useState("weekly");
  const [orderStatsRange, setOrderStatsRange] = useState("weekly");
  const [alertVisible, setAlertVisible] = useState(true);
  const [loading, setLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState({});
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);

      const data = await getAdminDashboard({
        year,
        salesPurchaseRange,
        customerRange,
        recentSalesRange,
        topSellingRange,
        categoryRange,
        orderStatsRange,
        dateFrom: formatDateParam(startDate),
        dateTo: formatDateParam(endDate),
      });

      setDashboardData(data || {});
      setAlertVisible(Boolean(data?.header?.alert));
    } catch (error) {
      console.error("Failed to load admin dashboard", error);
    } finally {
      setLoading(false);
    }
  }, [
    year,
    salesPurchaseRange,
    customerRange,
    recentSalesRange,
    topSellingRange,
    categoryRange,
    orderStatsRange,
    startDate,
    endDate,
  ]);

  useDashboardAutoRefresh(loadDashboard);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const header = dashboardData.header || {};
  const products = dashboardData.products || {};
  const salesPurchase = dashboardData.salesPurchase || {};
  const insights = dashboardData.insights || {};
  const salesStatics = dashboardData.salesStatics || {};

  const handleRecentTransactionViewAll = (activeTab) => {
    navigate(transactionRoutes[activeTab] || "/sales/invoice");
  };

  const handleStatsCardClick = (key) => {
    const route = statsRoutes[key];
    if (route) navigate(route);
  };

  return (
    <div className="space-y-5 pb-2">
      <div className="w-full space-y-4">
        <div className="flex justify-end">
          <ProductsDate
            startDate={startDate}
            endDate={endDate}
            onChange={(dates) => setDateRange(dates)}
          />
        </div>

        <AdminHeader
          name={header.name || "Admin"}
          order={header.displayOrders ?? header.todayOrders ?? 0}
          orderLabel={header.orderLabel || "Today"}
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

      <StatsGrid
        stats={dashboardData.stats}
        loading={loading}
        onCardClick={handleStatsCardClick}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:items-stretch">
        <div className="lg:col-span-1">
          <OverallInformation
            data={dashboardData.overall}
            customerPeriod={customerRange}
            onCustomerPeriodChange={setCustomerRange}
          />
        </div>
        <div className="lg:col-span-2">
          <SalesPurchaseCard
            data={salesPurchase.data || []}
            totalPurchase={salesPurchase.totalPurchase}
            totalSales={salesPurchase.totalSales}
            range={salesPurchaseRange}
            onRangeChange={setSalesPurchaseRange}
          />
        </div>
      </div>

      <ProductsView
        lowStock={products.lowStock || []}
        recentSales={products.recentSales || []}
        topSelling={products.topSelling || []}
        recentSalesPeriod={recentSalesRange}
        topSellingPeriod={topSellingRange}
        onLowStockViewAll={() => navigate("/products/low-stock")}
        onRecentSalesPeriod={setRecentSalesRange}
        onTopSellingPeriod={setTopSellingRange}
      />

      <CategoryView
        data={insights}
        categoryPeriod={categoryRange}
        orderStatsPeriod={orderStatsRange}
        onCategoryPeriodChange={setCategoryRange}
        onOrderStatsPeriodChange={setOrderStatsRange}
        onTopCustomersViewAll={() => navigate("/peoples/customers")}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 lg:items-stretch">
        <SalesStaticsCard
          data={salesStatics.data || []}
          revenue={salesStatics.revenue}
          expense={salesStatics.expense}
          year={year}
          onYearChange={setYear}
        />
        <RecentTransactionsCard
          transactionsByTab={dashboardData.recentTransactions || {}}
          loading={loading}
          onViewAll={handleRecentTransactionViewAll}
        />
      </div>

      <Footer />
    </div>
  );
};

export default Dashboard;
