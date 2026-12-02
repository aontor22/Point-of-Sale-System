import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function CashFlow() {
  return <FinanceTablePage config={financeConfigs.cashFlow} />;
}
