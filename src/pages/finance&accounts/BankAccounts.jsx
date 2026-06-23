import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function BankAccounts() {
  return <FinanceTablePage config={financeConfigs.bankAccounts} />;
}
