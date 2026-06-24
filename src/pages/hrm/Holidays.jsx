import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";

export default function Holidays() {
  return <HrmTablePage config={hrmConfigs.holidays} />;
}
