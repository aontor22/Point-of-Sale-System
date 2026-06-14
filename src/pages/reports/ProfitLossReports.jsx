import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function ProfitLossReports() {
  return <ReportsTablePage config={reportConfigs.profitLoss} />;
}
