import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function SaleReports() {
  return <ReportsTablePage config={reportConfigs.sales} />;
}
