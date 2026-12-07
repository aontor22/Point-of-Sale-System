import api from "@/lib/api";

export const getFinanceOptions = async () => {
  const response = await api.get("/finance/options");
  return response.data.data;
};

export const getReconciliationBankOptions = async () => (await api.get("/finance/bank-reconciliations/options")).data.data;
export const getTransferOptions = async () => (await api.get("/finance/money-transfer/options")).data.data;
export const getExpenseOptions = async () => (await api.get("/finance/expenses/options")).data.data;
export const getIncomeOptions = async () => (await api.get("/finance/income/options")).data.data;

export const getExpenses = async (params = {}) => {
  const response = await api.get("/finance/expenses", { params });
  return response.data.data;
};

export const createExpense = async (payload) => {
  const response = await api.post("/finance/expenses", payload);
  return response.data.data.expense;
};

export const updateExpense = async (id, payload) => {
  const response = await api.put(`/finance/expenses/${id}`, payload);
  return response.data.data.expense;
};

export const deleteExpense = async (id) => {
  const response = await api.delete(`/finance/expenses/${id}`);
  return response.data;
};

export const getIncomes = async (params = {}) => {
  const response = await api.get("/finance/income", { params });
  return response.data.data;
};

export const createIncome = async (payload) => {
  const response = await api.post("/finance/income", payload);
  return response.data.data.income;
};

export const updateIncome = async (id, payload) => {
  const response = await api.put(`/finance/income/${id}`, payload);
  return response.data.data.income;
};

export const deleteIncome = async (id) => {
  const response = await api.delete(`/finance/income/${id}`);
  return response.data;
};

export const getBankAccounts = async (params = {}) => {
  const response = await api.get("/finance/bank-accounts", { params });
  return response.data.data;
};

export const createBankAccount = async (payload) => {
  const response = await api.post("/finance/bank-accounts", payload);
  return response.data.data.bankAccount;
};

export const updateBankAccount = async (id, payload) => {
  const response = await api.put(`/finance/bank-accounts/${id}`, payload);
  return response.data.data.bankAccount;
};

export const deleteBankAccount = async (id) => {
  const response = await api.delete(`/finance/bank-accounts/${id}`);
  return response.data;
};

export const getMoneyTransfers = async (params = {}) => {
  const response = await api.get("/finance/money-transfer", { params });
  return response.data.data;
};

export const createMoneyTransfer = async (payload) => {
  const generatedId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const response = await api.post("/finance/money-transfer", {
    ...payload,
    requestId: payload.requestId || `BANK-TRANSFER:${generatedId}`,
  });
  return response.data.data.moneyTransfer;
};

export const updateMoneyTransfer = async (id, payload) => {
  const response = await api.put(`/finance/money-transfer/${id}`, payload);
  return response.data.data.moneyTransfer;
};

export const deleteMoneyTransfer = async (id) => {
  const response = await api.delete(`/finance/money-transfer/${id}`);
  return response.data;
};

export const getBalanceSheet = async (params = {}) => {
  const response = await api.get("/finance/balance-sheet", { params });
  return response.data.data;
};

export const getTrialBalance = async (params = {}) => {
  const response = await api.get("/finance/trial-balance", { params });
  return response.data.data;
};

export const getCashFlow = async (params = {}) => {
  const response = await api.get("/finance/cash-flow", { params });
  return response.data.data;
};

export const getAccountStatement = async (params = {}) => {
  const response = await api.get("/finance/account-statement", { params });
  return response.data.data;
};
