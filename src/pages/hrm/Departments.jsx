import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";

export default function Departments() {
  return <HrmTablePage config={hrmConfigs.departments} />;
}
