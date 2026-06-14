import api from "@/lib/api";

export const getPosOptions = async () => {
  const response = await api.get("/pos/options");
  return response.data.data;
};

export const getPosProducts = async (params = {}) => {
  const response = await api.get("/pos/products", { params });
  return response.data.data;
};

export const createPosOrder = async (payload) => {
  const response = await api.post("/pos/orders", payload);
  return response.data.data.sale;
};
