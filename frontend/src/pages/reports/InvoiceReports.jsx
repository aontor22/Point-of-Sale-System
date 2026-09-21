import ReportsTablePage from "./ReportsTablePage";
import { reportConfigs } from "./reportConfigs";

export default function InvoiceReports() {
  return <ReportsTablePage config={reportConfigs.invoices} />;
}
