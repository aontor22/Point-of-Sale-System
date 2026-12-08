import api from "@/lib/api";

export const getCoupons = async (params = {}) => {
  const response = await api.get("/promo/coupons", { params });
  return response.data.data;
};

export const createCoupon = async (payload) => {
  const response = await api.post("/promo/coupons", payload);
  return response.data.data.coupon;
};

export const updateCoupon = async (id, payload) => {
  const response = await api.put(`/promo/coupons/${id}`, payload);
  return response.data.data.coupon;
};

export const deleteCoupon = async (id) => {
  const response = await api.delete(`/promo/coupons/${id}`);
  return response.data;
};

export const getGiftCards = async (params = {}) => {
  const response = await api.get("/promo/gift-cards", { params });
  return response.data.data;
};

export const createGiftCard = async (payload) => {
  const response = await api.post("/promo/gift-cards", payload);
  return response.data.data.giftCard;
};

export const updateGiftCard = async (id, payload) => {
  const response = await api.put(`/promo/gift-cards/${id}`, payload);
  return response.data.data.giftCard;
};

export const deleteGiftCard = async (id) => {
  const response = await api.delete(`/promo/gift-cards/${id}`);
  return response.data;
};

export const getDiscounts = async (params = {}) => {
  const response = await api.get("/promo/discounts", { params });
  return response.data.data;
};

export const createDiscount = async (payload) => {
  const response = await api.post("/promo/discounts", payload);
  return response.data.data.discount;
};

export const updateDiscount = async (id, payload) => {
  const response = await api.put(`/promo/discounts/${id}`, payload);
  return response.data.data.discount;
};

export const deleteDiscount = async (id) => {
  const response = await api.delete(`/promo/discounts/${id}`);
  return response.data;
};

export const getDiscountOptions = async () => {
  const response = await api.get("/promo/discounts/options");
  return response.data.data;
};
