import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function MoneyTransfer() {
  return <FinanceTablePage config={financeConfigs.moneyTransfer} />;
}
