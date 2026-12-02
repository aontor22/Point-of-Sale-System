import { useState } from "react";
import HrmTablePage from "./HrmTablePage";
import { hrmConfigs } from "./hrmConfigs.jsx";
import { PayrollAttendanceDialog } from "./AttendanceReviewDialogs";
import PayrollOvertimeDialog from "./PayrollOvertimeDialog";
import PayrollOvertimeCorrectionDialog from "./PayrollOvertimeCorrectionDialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { canAll } from "@/utils/permissions";
import { REVIEW_READ } from "@/utils/attendanceReview";

export default function Payroll() {
  const [preview, setPreview] = useState(null);
  const [application, setApplication] = useState(null);
  const [correction, setCorrection] = useState(null);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [appliedIds, setAppliedIds] = useState(() => new Set());
  const hasAppliedOvertime = row => !!row && (row.overtimeApplied === true || appliedIds.has(row.id));
  const isRowLocked = row => !!row && (hasAppliedOvertime(row) ||
    Number.isSafeInteger(row.overtimeCorrectionCount) && row.overtimeCorrectionCount > 0);
  const hasOvertimeHistory = row => !!row && (hasAppliedOvertime(row) ||
    Number.isSafeInteger(row.overtimeCorrectionCount) && row.overtimeCorrectionCount > 0);
  return <div className="w-full min-w-0 [contain:inline-size]">
    <HrmTablePage config={hrmConfigs.payroll} refreshVersion={refreshVersion} isRowLocked={isRowLocked} renderExtraRowAction={row => <>
      {canAll(REVIEW_READ) && <DropdownMenuItem onClick={() => setPreview(row)}>Attendance preview</DropdownMenuItem>}
      {canAll(REVIEW_READ) && hasAppliedOvertime(row) && <DropdownMenuItem data-no-translate="" onClick={() => setApplication(row)}>View applied overtime</DropdownMenuItem>}
      {canAll(REVIEW_READ) && !hasAppliedOvertime(row) && <DropdownMenuItem data-no-translate="" onClick={() => setApplication(row)}>Overtime application</DropdownMenuItem>}
      {canAll(REVIEW_READ) && hasOvertimeHistory(row) && <DropdownMenuItem data-no-translate="" onClick={() => setCorrection(row)}>Overtime corrections & history</DropdownMenuItem>}
      {isRowLocked(row) && <DropdownMenuItem data-no-translate="" disabled>Payroll financial history is read-only</DropdownMenuItem>}
    </>} />
    {preview && <PayrollAttendanceDialog key={preview.id} item={preview} onClose={() => setPreview(null)} />}
    {application && <PayrollOvertimeDialog key={application.id} item={application} onClose={() => setApplication(null)} onMutation={saved => {
      if (saved) setAppliedIds(previous => new Set([...previous, application.id]));
      setRefreshVersion(version => version + 1);
    }} />}
    {correction && <PayrollOvertimeCorrectionDialog key={correction.id} item={correction} onClose={() => setCorrection(null)} onMutation={() => {
      setRefreshVersion(version => version + 1);
    }} />}
  </div>;
}
