import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";

export default function Designation() {
  return <HrmTablePage config={hrmConfigs.designations} />;
}
