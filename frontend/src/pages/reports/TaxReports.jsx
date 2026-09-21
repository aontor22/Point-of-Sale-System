import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function TaxReports() {
  return <ReportsTablePage config={reportConfigs.taxes} />;
}
