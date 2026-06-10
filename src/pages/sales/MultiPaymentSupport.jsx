import React from "react";
import SalesTablePage from "./SalesTablePage";

export default function MultiPaymentSupport() {
  return (
    <SalesTablePage
      title="Multi Payment Support"
      breadcrumbLabel="Multi Payment Support"
      endpoint="/sales/pos/multi-payment-support"
      hidePaymentMethodFilter
    />
  );
}
