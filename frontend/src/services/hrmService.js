import api from "@/lib/api";

export const getHrmOptions = async () => {
  const response = await api.get("/hrm/options");
  return response.data.data;
};

export const getEmployeeOptions = async () => (await api.get("/hrm/employees/options")).data.data;

const unwrap = (response, key) => response.data.data?.[key] ?? response.data.data;

const prepareEmployeePayload = (payload = {}) => {
  const { photoFile, ...body } = payload;
  if (!(photoFile instanceof File)) return body;

  const formData = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    if (value === undefined) return;
    formData.append(key, value === null ? "" : String(value));
  });
  formData.append("photo", photoFile);
  return formData;
};

export const getEmployees = async (params = {}) => (await api.get("/hrm/employees", { params })).data.data;
export const createEmployee = async (payload) => unwrap(await api.post("/hrm/employees", prepareEmployeePayload(payload)), "employee");
export const updateEmployee = async (id, payload) => unwrap(await api.put(`/hrm/employees/${id}`, prepareEmployeePayload(payload)), "employee");
export const deleteEmployee = async (id) => api.delete(`/hrm/employees/${id}`);

export const getAttendanceOptions = async () => (await api.get("/hrm/attendance/options")).data.data;
export const getAttendance = async (params = {}) => (await api.get("/hrm/attendance", { params })).data.data;
export const createAttendance = async (payload) => unwrap(await api.post("/hrm/attendance", payload), "attendance");
export const updateAttendance = async (id, payload) => unwrap(await api.put(`/hrm/attendance/${id}`, payload), "attendance");
export const deleteAttendance = async (id) => api.delete(`/hrm/attendance/${id}`);

export const getDepartments = async (params = {}) => (await api.get("/hrm/departments", { params })).data.data;
export const createDepartment = async (payload) => unwrap(await api.post("/hrm/departments", payload), "department");
export const updateDepartment = async (id, payload) => unwrap(await api.put(`/hrm/departments/${id}`, payload), "department");
export const deleteDepartment = async (id) => api.delete(`/hrm/departments/${id}`);

export const getDesignations = async (params = {}) => (await api.get("/hrm/designations", { params })).data.data;
export const createDesignation = async (payload) => unwrap(await api.post("/hrm/designations", payload), "position");
export const updateDesignation = async (id, payload) => unwrap(await api.put(`/hrm/designations/${id}`, payload), "position");
export const deleteDesignation = async (id) => api.delete(`/hrm/designations/${id}`);

export const getShifts = async (params = {}) => (await api.get("/hrm/shifts", { params })).data.data;
export const createShift = async (payload) => unwrap(await api.post("/hrm/shifts", payload), "shift");
export const updateShift = async (id, payload) => unwrap(await api.put(`/hrm/shifts/${id}`, payload), "shift");
export const deleteShift = async (id) => api.delete(`/hrm/shifts/${id}`);

export const getLeaveOptions = async () => (await api.get("/hrm/leaves/options")).data.data;
export const getLeaves = async (params = {}) => (await api.get("/hrm/leaves", { params })).data.data;
export const createLeave = async (payload) => unwrap(await api.post("/hrm/leaves", payload), "leave");
export const updateLeave = async (id, payload) => unwrap(await api.put(`/hrm/leaves/${id}`, payload), "leave");
export const deleteLeave = async (id) => api.delete(`/hrm/leaves/${id}`);

export const getHolidays = async (params = {}) => (await api.get("/hrm/holidays", { params })).data.data;
export const createHoliday = async (payload) => unwrap(await api.post("/hrm/holidays", payload), "holiday");
export const updateHoliday = async (id, payload) => unwrap(await api.put(`/hrm/holidays/${id}`, payload), "holiday");
export const deleteHoliday = async (id) => api.delete(`/hrm/holidays/${id}`);

export const getPayrollOptions = async () => (await api.get("/hrm/payroll/options")).data.data;
export const getPayrolls = async (params = {}) => (await api.get("/hrm/payroll", { params })).data.data;
export const createPayroll = async (payload) => unwrap(await api.post("/hrm/payroll", payload), "payroll");
export const updatePayroll = async (id, payload) => unwrap(await api.put(`/hrm/payroll/${id}`, payload), "payroll");
export const deletePayroll = async (id) => api.delete(`/hrm/payroll/${id}`);
