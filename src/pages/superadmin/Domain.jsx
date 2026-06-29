import React from "react";
import SuperAdminTablePage from "./SuperAdminTablePage";
import { domainConfig } from "./superAdminConfigs";

export default function Domain() {
  return <SuperAdminTablePage config={domainConfig} />;
}
