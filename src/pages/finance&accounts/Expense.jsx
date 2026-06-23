import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function Expense() {
  return <FinanceTablePage config={financeConfigs.expenses} />;
}
