import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";

export default function Attendance() {
  return <HrmTablePage config={hrmConfigs.attendance} />;
}
