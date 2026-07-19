import api from "@/lib/api";

const prepareUserPayload = (payload = {}) => {
  const { avatarFile, ...body } = payload;
  if (!(avatarFile instanceof File)) return body;

  const formData = new FormData();
  Object.entries(body).forEach(([key, value]) => {
    if (value === undefined) return;
    formData.append(key, value === null ? "" : String(value));
  });
  formData.append("avatar", avatarFile);
  return formData;
};

export const getUsers = async (params = {}) => {
  const response = await api.get("/users", { params });
  return response.data.data;
};

export const getUserById = async (id) => {
  const response = await api.get(`/users/${id}`);
  return response.data.data.user;
};

export const createUser = async (payload) => {
  const response = await api.post("/users", prepareUserPayload(payload));
  return response.data.data.user;
};

export const updateUser = async (id, payload) => {
  const response = await api.put(`/users/${id}`, prepareUserPayload(payload));
  return response.data.data.user;
};

export const deleteUser = async (id) => {
  const response = await api.delete(`/users/${id}`);
  return response.data;
};
