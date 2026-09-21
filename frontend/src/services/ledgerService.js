import api from "@/lib/api";

export const getLedgerOptions = async () => {
  const response = await api.get("/ledgers/options");
  return response.data.data;
};

export const getLedgerParties = async (params = {}) => {
  const response = await api.get("/ledgers/parties", { params });
  return response.data.data;
};

export const getPartyStatement = async (params = {}) => {
  const response = await api.get("/ledgers/statement", { params });
  return response.data.data;
};

export const createPartySettlement = async (payload) => {
  const response = await api.post("/ledgers/settlements", payload);
  return response.data.data;
};
