import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function AccountStatement() {
  return <FinanceTablePage config={financeConfigs.accountStatement} />;
}
