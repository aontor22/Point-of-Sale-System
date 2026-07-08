import api from "@/lib/api";

export const getCurrencyState = async () => {
  const response = await api.get("/currency");
  return response.data.data;
};

export const saveCurrencyPreference = async (currencyCode) => {
  const response = await api.put("/currency/preference", { currencyCode });
  return response.data.data;
};

export const convertCurrency = async ({ amount, currencyCode }) => {
  const response = await api.post("/currency/convert", { amount, currencyCode });
  return response.data.data;
};
