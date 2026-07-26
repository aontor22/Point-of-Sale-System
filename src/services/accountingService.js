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

const requestId = (prefix) => `${prefix}:${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;

export const getTaxCodes = async (params = {}) => (await api.get("/finance/tax-codes", { params })).data.data;
export const createTaxCode = async (payload) => (await api.post("/finance/tax-codes", payload)).data.data.taxCode;
export const updateTaxCode = async (id, payload) => (await api.put(`/finance/tax-codes/${id}`, payload)).data.data.taxCode;
export const getTaxSummary = async (params = {}) => (await api.get("/finance/tax-summary", { params })).data.data;
export const createTaxAdjustment = async (payload) => (await api.post("/finance/tax-adjustments", { ...payload, requestId: payload.requestId || requestId("TAX-ADJ") })).data.data;
export const syncTaxAccounting = async (fiscalPeriodId) => (await api.post("/finance/tax-accounting/sync", { fiscalPeriodId })).data.data;

export const getBankReconciliations = async (params = {}) => (await api.get("/finance/bank-reconciliations", { params })).data.data;
export const createBankReconciliation = async (payload) => (await api.post("/finance/bank-reconciliations", { ...payload, requestId: payload.requestId || requestId("BANK-RECON") })).data.data;
export const autoMatchBankReconciliation = async (id) => (await api.post(`/finance/bank-reconciliations/${id}/auto-match`)).data.data;
export const matchBankStatementLine = async (id, lineId, payload) => (await api.post(`/finance/bank-reconciliations/${id}/lines/${lineId}/match`, payload)).data.data.line;
export const completeBankReconciliation = async (id) => (await api.post(`/finance/bank-reconciliations/${id}/complete`)).data.data;
export const getPeriodClosePreview = async (id) => (await api.get(`/finance/fiscal-periods/${id}/close-preview`)).data.data;
