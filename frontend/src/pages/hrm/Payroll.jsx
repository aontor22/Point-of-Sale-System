import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";

export default function Payroll() {
  return <HrmTablePage config={hrmConfigs.payroll} />;
}
