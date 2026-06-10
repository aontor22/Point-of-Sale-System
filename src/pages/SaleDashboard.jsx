import BestSellerCard from "@/components/ui/BestSellers";
import Footer from "@/components/ui/Footer";
import RecentTransactionsCard from "@/components/ui/RecentTransactionsCard";
import SalesAnalyticsCard from "@/components/ui/SalesAnalyticsCard";
import SalesByCountriesCard from "@/components/ui/SalesByCountriesCard";
import { getSalesDashboard } from "@/services/salesService";

import React, { useEffect, useState } from "react";

const SaleDashboard = () => {
  const [loading, setLoading] = useState(false);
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

  const loadDashboard = async () => {
    try {
      setLoading(true);
      const data = await getSalesDashboard();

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
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-1">
          <BestSellerCard
            items={dashboardData.bestSellers}
            loading={loading}
          />
        </div>

        <div className="lg:col-span-2">
          <RecentTransactionsCard
            transactionsByTab={dashboardData.recentTransactions}
            loading={loading}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <SalesAnalyticsCard
          data={dashboardData.salesAnalytics}
          loading={loading}
        />

        <SalesByCountriesCard
          label={dashboardData.salesByCountries?.label}
          sales={dashboardData.salesByCountries?.sales}
          changePercent={dashboardData.salesByCountries?.changePercent}
          loading={loading}
        />
      </div>

      <Footer />
    </div>
  );
};

export default SaleDashboard;