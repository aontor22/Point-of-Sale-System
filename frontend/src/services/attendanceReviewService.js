import api from "@/lib/api";
const unwrap = response => {
  if (response.data?.success !== true || !response.data.data) throw new Error("Review response unavailable");
  return response.data.data;
};
const options = signal => ({ signal, timeout: 20000 });
const overtimePath = id => `/hrm/attendance/${encodeURIComponent(id)}/overtime-decision`;
export const getOvertimeReview = async (id, signal) => unwrap(await api.get(overtimePath(id), options(signal)));
export const saveOvertimeDecision = async (id, payload, signal) => unwrap(await api.post(overtimePath(id), payload, options(signal)));
export const getPayrollAttendancePreview = async (id, signal) => unwrap(await api.get(`/hrm/payroll/${encodeURIComponent(id)}/attendance-preview`, options(signal)));

const payrollApplicationPath = id => `/hrm/payroll/${encodeURIComponent(id)}/overtime-application`;
export const getPayrollOvertimeSummary = async (id, signal) => unwrap(await api.get(`/hrm/payroll/${encodeURIComponent(id)}/overtime-summary`, options(signal)));
export const getPayrollOvertimeApplication = async (id, signal) => unwrap(await api.get(payrollApplicationPath(id), options(signal)));
export const quotePayrollOvertime = async (id, hourlyRate, signal) => unwrap(await api.post(`${payrollApplicationPath(id)}/quote`, { hourlyRate }, options(signal)));
export const applyPayrollOvertime = async (id, payload, signal) => unwrap(await api.post(payrollApplicationPath(id), payload, options(signal)));
