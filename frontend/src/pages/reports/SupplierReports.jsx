import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function SupplierReports() {
  return <ReportsTablePage config={reportConfigs.suppliers} />;
}
