import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function Quotation() {
  return (
    <SalesTablePage
      title="Quotation"
      breadcrumbLabel="Quotation"
      endpoint="/sales/quotations"
      fixedStatusFilter
    />
  );
}
