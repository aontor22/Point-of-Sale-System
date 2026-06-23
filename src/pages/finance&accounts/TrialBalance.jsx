import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function TrialBalance() {
  return <FinanceTablePage config={financeConfigs.trialBalance} />;
}
