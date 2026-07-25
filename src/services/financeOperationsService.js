import api from "@/lib/api";

export const makeFinanceRequestId = (prefix = "FIN") => {
  const id = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  return `${prefix}:${id}`;
};

export const getFinanceOperationsOptions = async () => {
  const response = await api.get("/finance/operations/options");
  return response.data.data;
};

export const getCashRegisters = async (params = {}) => {
  const response = await api.get("/finance/cash-registers", { params });
  return response.data.data;
};

export const createCashRegister = async (payload) => {
  const response = await api.post("/finance/cash-registers", payload);
  return response.data.data.cashRegister;
};

export const updateCashRegister = async (id, payload) => {
  const response = await api.put(`/finance/cash-registers/${id}`, payload);
  return response.data.data.cashRegister;
};

export const getCashSessions = async (params = {}) => {
  const response = await api.get("/finance/cash-sessions", { params });
  return response.data.data;
};

export const openCashSession = async (payload) => {
  const response = await api.post("/finance/cash-sessions/open", {
    ...payload,
    requestId: payload.requestId || makeFinanceRequestId("CASH-OPEN"),
  });
  return response.data.data;
};

export const addCashMovement = async (sessionId, payload) => {
  const response = await api.post(`/finance/cash-sessions/${sessionId}/movements`, {
    ...payload,
    requestId: payload.requestId || makeFinanceRequestId("CASH-MOVE"),
  });
  return response.data.data;
};

export const previewDailyClosing = async (cashSessionId) => {
  const response = await api.get("/finance/daily-closings/preview", { params: { cashSessionId } });
  return response.data.data;
};

export const closeCashSession = async (sessionId, payload) => {
  const response = await api.post(`/finance/cash-sessions/${sessionId}/close`, {
    ...payload,
    requestId: payload.requestId || makeFinanceRequestId("CASH-CLOSE"),
  });
  return response.data.data;
};

export const getDailyClosings = async (params = {}) => {
  const response = await api.get("/finance/daily-closings", { params });
  return response.data.data;
};

export const getBankTransactions = async (params = {}) => {
  const response = await api.get("/finance/bank-transactions", { params });
  return response.data.data;
};

export const getJournalEntries = async (params = {}) => {
  const response = await api.get("/finance/journal-entries", { params });
  return response.data.data;
};

export const createJournalEntry = async (payload) => {
  const response = await api.post("/finance/journal-entries", {
    ...payload,
    requestId: payload.requestId || makeFinanceRequestId("JOURNAL"),
  });
  return response.data.data;
};

export const postJournalEntry = async (id) => {
  const response = await api.post(`/finance/journal-entries/${id}/post`);
  return response.data.data;
};

export const voidJournalEntry = async (id, reason) => {
  const response = await api.post(`/finance/journal-entries/${id}/void`, {
    requestId: makeFinanceRequestId("JOURNAL-VOID"),
    reason,
  });
  return response.data.data;
};
