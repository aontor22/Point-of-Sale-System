import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function SplitHoldBill() {
  return (
    <SalesTablePage
      title="Split/Hold Bill"
      breadcrumbLabel="Split/Hold Bill"
      endpoint="/sales/pos/split-hold-bills"
      fixedStatusFilter
    />
  );
}
