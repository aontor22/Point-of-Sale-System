import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function ExpenseReports() {
  return <ReportsTablePage config={reportConfigs.expenses} />;
}
