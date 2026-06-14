import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function IncomeReports() {
  return <ReportsTablePage config={reportConfigs.incomes} />;
}
