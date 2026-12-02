import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function BalanceSheet() {
  return <FinanceTablePage config={financeConfigs.balanceSheet} />;
}
