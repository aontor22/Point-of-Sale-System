import api from "@/lib/api";

const BASE = "/hrm/attendance/passkeys";
const post = async (path, body, signal) => {
  const response = await api.post(`${BASE}${path}`, body, { signal, timeout: 20000 });
  if (response.data?.success !== true || !response.data.data) throw new Error("Attendance response unavailable.");
  return response.data.data;
};
export const getSelfAttendance = signal => post("/self/status", {}, signal);
export const prepareAttendanceRegistration = (password, signal) => post("/register/options", { password }, signal);
export const verifyAttendanceRegistration = (challengeId, response, signal) => post("/register/verify", { challengeId, response }, signal);
export const prepareAttendancePunch = (purpose, signal) => post("/punch/options", { purpose }, signal);
export const verifyAttendancePunch = (challengeId, response, signal) => post("/punch/verify", { challengeId, response }, signal);
export const revokeAttendancePasskey = (passkeyId, password, signal) => post("/self/revoke", { passkeyId, password }, signal);
