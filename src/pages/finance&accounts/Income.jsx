import FinanceTablePage from "./FinanceTablePage";
import { financeConfigs } from "./financeConfigs.jsx";

export default function Income() {
  return <FinanceTablePage config={financeConfigs.income} />;
}
