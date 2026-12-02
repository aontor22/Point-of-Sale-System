import BestSellerCard from "@/components/ui/BestSellers";
import Footer from "@/components/ui/Footer";
import RecentTransactionsCard from "@/components/ui/RecentTransactionsCard";
import SalesAnalyticsCard from "@/components/ui/SalesAnalyticsCard";
import SalesByCountriesCard from "@/components/ui/SalesByCountriesCard";
import { getSalesDashboard } from "@/services/salesService";

import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDashboardAutoRefresh } from "@/hooks/useDashboardAutoRefresh";

const transactionRoutes = {
  Sale: "/sales/sales/online-orders",
  Purchase: "/purchases/purchases",
  Quotation: "/sales/quotation",
  Expenses: "/finance/expenses",
  Invoices: "/sales/invoice",
};

const SaleDashboard = () => {
  const navigate = useNavigate();

  const currentYear = new Date().getFullYear();

  const [loading, setLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [countryRange, setCountryRange] = useState("this_week");

  const [dashboardData, setDashboardData] = useState({
    bestSellers: [],
    recentTransactions: {},
    salesAnalytics: [],
    salesByCountries: {
      label: "No Country",
      sales: 0,
      amount: 0,
      changePercent: 0,
    },
  });

  const loadDashboard = useCallback(async () => {
    try {
      setLoading(true);

      const data = await getSalesDashboard({
        year: selectedYear,
        countryRange,
      });

      setDashboardData({
        bestSellers: data.bestSellers || [],
        recentTransactions: data.recentTransactions || {},
        salesAnalytics: data.salesAnalytics || [],
        salesByCountries: data.salesByCountries || {
          label: "No Country",
          sales: 0,
          amount: 0,
          changePercent: 0,
        },
      });
    } catch (error) {
      console.error("Failed to load sales dashboard", error);
    } finally {
      setLoading(false);
    }
  }, [selectedYear, countryRange]);

  useDashboardAutoRefresh(loadDashboard);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const handleBestSellerViewAll = () => {
    navigate("/products");
  };

  const handleTransactionViewAll = (activeTab) => {
    const route = transactionRoutes[activeTab] || "/sales/sales/online-orders";
    navigate(route);
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <BestSellerCard
            items={dashboardData.bestSellers}
            loading={loading}
            onViewAll={handleBestSellerViewAll}
          />
        </div>

        <div className="lg:col-span-2">
          <RecentTransactionsCard
            transactionsByTab={dashboardData.recentTransactions}
            loading={loading}
            onViewAll={handleTransactionViewAll}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SalesAnalyticsCard
          data={dashboardData.salesAnalytics}
          loading={loading}
          year={selectedYear}
          onYearChange={setSelectedYear}
        />

        <SalesByCountriesCard
          label={dashboardData.salesByCountries?.label}
          sales={dashboardData.salesByCountries?.sales}
          changePercent={dashboardData.salesByCountries?.changePercent}
          loading={loading}
          selectedRange={countryRange}
          onRangeChange={setCountryRange}
        />
      </div>

      <Footer />
    </div>
  );
};

export default SaleDashboard;
