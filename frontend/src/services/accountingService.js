import api from "@/lib/api";

export const getChartAccounts = async (params = {}) => (await api.get("/finance/accounts", { params })).data.data;
export const createChartAccount = async (payload) => (await api.post("/finance/accounts", payload)).data.data.account;
export const updateChartAccount = async (id, payload) => (await api.put(`/finance/accounts/${id}`, payload)).data.data.account;
export const getFiscalPeriods = async () => (await api.get("/finance/fiscal-periods")).data.data;
export const createFiscalPeriod = async (payload) => (await api.post("/finance/fiscal-periods", payload)).data.data.fiscalPeriod;
export const changeFiscalPeriod = async (id, action) => (await api.post(`/finance/fiscal-periods/${id}/${action}`)).data.data.fiscalPeriod;
export const syncAccounting = async (limit = 250) => (await api.post("/finance/accounting/sync", { limit })).data.data;
export const getFinancialStatements = async (params = {}) => (await api.get("/finance/financial-statements", { params })).data.data;
export const getGeneralLedger = async (params = {}) => (await api.get("/finance/general-ledger", { params })).data.data;

const requestId = (prefix) => `${prefix}:${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;

export const getTaxCodes = async (params = {}) => (await api.get("/finance/tax-codes", { params })).data.data;
export const createTaxCode = async (payload) => (await api.post("/finance/tax-codes", payload)).data.data.taxCode;
export const updateTaxCode = async (id, payload) => (await api.put(`/finance/tax-codes/${id}`, payload)).data.data.taxCode;
export const getTaxSummary = async (params = {}) => (await api.get("/finance/tax-summary", { params })).data.data;
export const createTaxAdjustment = async (payload) => (await api.post("/finance/tax-adjustments", { ...payload, requestId: payload.requestId || requestId("TAX-ADJ") })).data.data;
export const syncTaxAccounting = async (fiscalPeriodId) => (await api.post("/finance/tax-accounting/sync", { fiscalPeriodId })).data.data;

export const getReconciliationMatchOptions = async (id, lineId) => (await api.get(`/finance/bank-reconciliations/${encodeURIComponent(id)}/lines/${encodeURIComponent(lineId)}/options`)).data.data;
export const getBankReconciliations = async (params = {}) => (await api.get("/finance/bank-reconciliations", { params })).data.data;
export const createBankReconciliation = async (payload) => (await api.post("/finance/bank-reconciliations", { ...payload, requestId: payload.requestId || requestId("BANK-RECON") })).data.data;
export const autoMatchBankReconciliation = async (id) => (await api.post(`/finance/bank-reconciliations/${id}/auto-match`)).data.data;
export const matchBankStatementLine = async (id, lineId, payload) => (await api.post(`/finance/bank-reconciliations/${id}/lines/${lineId}/match`, payload)).data.data.line;
export const completeBankReconciliation = async (id) => (await api.post(`/finance/bank-reconciliations/${id}/complete`)).data.data;
export const getPeriodClosePreview = async (id) => (await api.get(`/finance/fiscal-periods/${id}/close-preview`)).data.data;

export const getFixedAssets = async (params = {}) => (await api.get("/finance/fixed-assets", { params })).data.data;
export const createFixedAsset = async (payload) => (await api.post("/finance/fixed-assets", payload)).data.data.fixedAsset;
export const depreciateFixedAsset = async (id, payload = {}) => (await api.post(`/finance/fixed-assets/${id}/depreciate`, { ...payload, requestId: payload.requestId || requestId("ASSET-DEP") })).data.data;
export const disposeFixedAsset = async (id, payload = {}) => (await api.post(`/finance/fixed-assets/${id}/dispose`, payload)).data.data;
export const getBudgets = async (params = {}) => (await api.get("/finance/budgets", { params })).data.data;
export const createBudget = async (payload) => (await api.post("/finance/budgets", payload)).data.data.budget;
export const updateBudget = async (id, payload) => (await api.put(`/finance/budgets/${id}`, payload)).data.data.budget;
export const approveBudget = async (id, lock = false) => (await api.post(`/finance/budgets/${id}/approve`, { lock })).data.data.budget;
export const getBudgetVariance = async (budgetId) => (await api.get("/finance/budget-variance", { params: { budgetId } })).data.data;
export const getPayrollAccounting = async (params = {}) => (await api.get("/finance/payroll-accounting", { params })).data.data;
export const accruePayrollAccounting = async (id, payload = {}) => (await api.post(`/finance/payroll-accounting/${id}/accrue`, payload)).data.data;
export const payPayrollAccounting = async (id, payload = {}) => (await api.post(`/finance/payroll-accounting/${id}/pay`, payload)).data.data;
