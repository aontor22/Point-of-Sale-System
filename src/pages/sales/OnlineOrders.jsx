import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function OnlineOrders() {
  return (
    <SalesTablePage
      title="Online Orders"
      breadcrumbLabel="Online Orders"
      endpoint="/sales/online-orders"
    />
  );
}
