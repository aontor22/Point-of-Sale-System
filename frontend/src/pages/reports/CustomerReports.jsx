import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function CustomerReports() {
  return <ReportsTablePage config={reportConfigs.customers} />;
}
