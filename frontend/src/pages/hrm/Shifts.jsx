import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";

export default function Shifts() {
  return <HrmTablePage config={hrmConfigs.shifts} />;
}
