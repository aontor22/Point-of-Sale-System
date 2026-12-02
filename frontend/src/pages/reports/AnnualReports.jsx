import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function AnnualReports() {
  return <ReportsTablePage config={reportConfigs.annual} />;
}
