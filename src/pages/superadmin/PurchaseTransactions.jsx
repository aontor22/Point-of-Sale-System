import React from "react";
import SuperAdminTablePage from "./SuperAdminTablePage";
import { transactionConfig } from "./superAdminConfigs";

export default function PurchaseTransactions() {
  return <SuperAdminTablePage config={transactionConfig} />;
}
