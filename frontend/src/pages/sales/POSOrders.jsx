import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function POSOrders() {
  return (
    <SalesTablePage
      title="POS Orders"
      breadcrumbLabel="POS Orders"
      endpoint="/sales/pos-orders"
    />
  );
}
