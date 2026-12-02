import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function ProductReports() {
  return <ReportsTablePage config={reportConfigs.products} />;
}
