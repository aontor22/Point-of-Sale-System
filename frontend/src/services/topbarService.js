import api from "@/lib/api";

export const getNotifications = async (params = {}) => {
  const response = await api.get("/topbar/notifications", { params });
  return response.data.data;
};

export const createNotification = async (payload) => {
  const response = await api.post("/topbar/notifications", payload);
  return response.data.data.notification;
};

export const markNotificationRead = async (id) => {
  const response = await api.put(`/topbar/notifications/${id}/read`);
  return response.data.data.notification;
};

export const markAllNotificationsRead = async () => {
  const response = await api.put("/topbar/notifications/read-all");
  return response.data;
};

export const deleteNotification = async (id) => {
  const response = await api.delete(`/topbar/notifications/${id}`);
  return response.data;
};

export const getMessageRecipients = async (params = {}) => {
  const response = await api.get("/topbar/message-recipients", { params });
  return response.data.data;
};

export const getMessages = async (params = {}) => {
  const response = await api.get("/topbar/messages", { params });
  return response.data.data;
};

export const createMessage = async (payload) => {
  const response = await api.post("/topbar/messages", payload);
  return response.data.data.message;
};

export const markMessageRead = async (id) => {
  const response = await api.put(`/topbar/messages/${id}/read`);
  return response.data.data.message;
};

export const deleteMessage = async (id) => {
  const response = await api.delete(`/topbar/messages/${id}`);
  return response.data;
};
