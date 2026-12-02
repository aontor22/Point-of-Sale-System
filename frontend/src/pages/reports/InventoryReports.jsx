import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function InventoryReports() {
  return <ReportsTablePage config={reportConfigs.inventory} />;
}
