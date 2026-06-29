import React from "react";
import SuperAdminTablePage from "./SuperAdminTablePage";
import { activityLogConfig } from "./superAdminConfigs";

export default function ActivityLog() {
  return <SuperAdminTablePage config={activityLogConfig} />;
}
