import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";

export default function Employee() {
  return <HrmTablePage config={hrmConfigs.employees} />;
}
