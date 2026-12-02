// Display only the current server-resolved calendar expectation. Never infer
// attendance, pay, or permission to punch from this informational metadata.
const unavailable = () => ({ label: "Calendar information unavailable", detail: "Refresh status or ask your administrator to confirm the calendar.", review: false });
const validDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
};
export function attendanceCalendarDisplay(status) {
  const calendar = status?.calendar;
  if (!validDate(status?.workDate)) return { label: "Calendar date unavailable", detail: "No resolved work date is available.", review: false };
  if (!calendar || calendar.workDate !== status.workDate || typeof calendar.holiday !== "boolean" || typeof calendar.reviewRequired !== "boolean" || !["NONE", "APPROVED_FULL_DAY", "REVIEW_REQUIRED"].includes(calendar.leave)) return unavailable();
  if (calendar.leave === "REVIEW_REQUIRED" && !calendar.reviewRequired) return unavailable();
  const expected = calendar.reviewRequired ? "REVIEW_REQUIRED" : calendar.holiday ? "HOLIDAY" : calendar.leave === "APPROVED_FULL_DAY" ? "APPROVED_LEAVE" : "NO_CALENDAR_EXEMPTION";
  if (calendar.expectation !== expected) return unavailable();
  const flags = [];
  if (calendar.holiday) flags.push("Holiday");
  if (calendar.leave === "APPROVED_FULL_DAY") flags.push("Approved full-day leave");
  if (calendar.reviewRequired) return { label: [...flags, "Calendar review required"].join(" · "), detail: "Some calendar records need administrator review. Do not infer leave entitlement, absence or payroll adjustments from this notice.", review: true };
  if (flags.length) return { label: flags.join(" · "), detail: "Calendar exemption recorded for this work date. Actual attendance can still be recorded within the permitted shift windows.", review: false };
  return { label: "No calendar exemption", detail: "No matching active holiday or approved full-day leave was reported for this work date.", review: false };
}
