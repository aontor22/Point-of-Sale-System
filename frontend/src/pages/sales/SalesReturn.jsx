import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function SalesReturn() {
  return (
    <SalesTablePage
      title="Sales Return"
      breadcrumbLabel="Sales Return"
      endpoint="/sales/returns"
      fixedStatusFilter
    />
  );
}
