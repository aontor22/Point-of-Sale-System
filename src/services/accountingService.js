import api from "@/lib/api";

export const getChartAccounts = async (params = {}) => (await api.get("/finance/accounts", { params })).data.data;
export const createChartAccount = async (payload) => (await api.post("/finance/accounts", payload)).data.data.account;
export const updateChartAccount = async (id, payload) => (await api.put(`/finance/accounts/${id}`, payload)).data.data.account;
export const getFiscalPeriods = async () => (await api.get("/finance/fiscal-periods")).data.data;
export const createFiscalPeriod = async (payload) => (await api.post("/finance/fiscal-periods", payload)).data.data.fiscalPeriod;
export const changeFiscalPeriod = async (id, action) => (await api.post(`/finance/fiscal-periods/${id}/${action}`)).data.data.fiscalPeriod;
export const syncAccounting = async (limit = 1000) => (await api.post("/finance/accounting/sync", { limit })).data.data;
export const getFinancialStatements = async (params = {}) => (await api.get("/finance/financial-statements", { params })).data.data;
export const getGeneralLedger = async (params = {}) => (await api.get("/finance/general-ledger", { params })).data.data;
