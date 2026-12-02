import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function Invoice() {
  return (
    <SalesTablePage
      title="Invoice"
      breadcrumbLabel="Invoice"
      endpoint="/sales/invoices"
    />
  );
}
