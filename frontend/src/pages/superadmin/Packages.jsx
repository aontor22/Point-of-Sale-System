import React from "react";
import SuperAdminTablePage from "./SuperAdminTablePage";
import { packageConfig } from "./superAdminConfigs";

export default function Packages() {
  return <SuperAdminTablePage config={packageConfig} />;
}
