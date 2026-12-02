import api from "@/lib/api";

const unwrap = response => {
  if (response.data?.success !== true || !response.data.data) {
    throw new Error("Overtime correction response unavailable");
  }
  return response.data.data;
};
const options = signal => ({ signal, timeout: 20000 });
const payrollPath = id => `/hrm/payroll/${encodeURIComponent(id)}/overtime-corrections`;
const correctionPath = id => `/hrm/payroll/overtime-corrections/${encodeURIComponent(id)}`;

export const getPayrollOvertimeCorrections = async (id, signal) =>
  unwrap(await api.get(payrollPath(id), options(signal)));

export const requestPayrollOvertimeCorrection = async (id, payload, signal) =>
  unwrap(await api.post(payrollPath(id), payload, options(signal)));

export const reviewPayrollOvertimeCorrection = async (correctionId, payload, signal) =>
  unwrap(await api.post(`${correctionPath(correctionId)}/review`, payload, options(signal)));

export const applyPayrollOvertimeCorrection = async (correctionId, signal) =>
  unwrap(await api.post(`${correctionPath(correctionId)}/apply`, {}, options(signal)));
