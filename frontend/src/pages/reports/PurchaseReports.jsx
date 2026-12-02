import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function PurchaseReports() {
  return <ReportsTablePage config={reportConfigs.purchases} />;
}
