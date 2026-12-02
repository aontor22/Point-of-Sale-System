import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function ReturnExchange() {
  return (
    <SalesTablePage
      title="Return/Exchange"
      breadcrumbLabel="Return/Exchange"
      endpoint="/sales/pos/return-exchange"
      fixedStatusFilter
      enableReturnExchange
    />
  );
}
