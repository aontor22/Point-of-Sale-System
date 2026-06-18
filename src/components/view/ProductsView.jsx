import React from "react";
import LowStockProducts from "../ui/LowStockProducts";
import RecentSales from "../ui/RecentSales";
import TopSellingProducts from "../ui/TopSellingProducts";

export default function ProductsView({
  lowStock = [],
  recentSales = [],
  topSelling = [],
  recentSalesPeriod = "today",
  topSellingPeriod = "today",
  onLowStockViewAll,
  onRecentSalesPeriod,
  onTopSellingPeriod,
}) {
  return (
    <div className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-stretch">
      <LowStockProducts items={lowStock} onViewAll={onLowStockViewAll} />
      <RecentSales
        items={recentSales}
        period={recentSalesPeriod}
        onChangePeriod={onRecentSalesPeriod}
      />
      <TopSellingProducts
        items={topSelling}
        period={topSellingPeriod}
        onChangePeriod={onTopSellingPeriod}
      />
    </div>
  );
}
