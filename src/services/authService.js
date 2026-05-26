import api from "../lib/api";

const ADMIN_EMAIL = "admin@zensoftlab.com";

export const TOKEN_KEY = "zensoft_pos_token";
export const USER_KEY = "zensoft_pos_user";

const setApiAuthHeader = (token) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

export const loginUser = async (password) => {
  const response = await api.post("/auth/login", {
    email: ADMIN_EMAIL,
    password,
  });

  console.log("LOGIN RESPONSE:", response.data);

  const token =
    response.data?.data?.token ||
    response.data?.token ||
    response.data?.accessToken ||
    response.data?.access_token;

  const user =
    response.data?.data?.user ||
    response.data?.user ||
    null;

  if (!token) {
    throw new Error("Token not found in login response");
  }

  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));

  setApiAuthHeader(token);

  console.log("SAVED TOKEN:", localStorage.getItem(TOKEN_KEY));

  return user;
};

export const getAuthToken = () => {
  return localStorage.getItem(TOKEN_KEY);
};

export const getCurrentUser = () => {
  const user = localStorage.getItem(USER_KEY);

  if (!user || user === "undefined") return null;

  try {
    return JSON.parse(user);
  } catch {
    return null;
  }
};

export const clearAuth = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  setApiAuthHeader(null);
};

export const isAuthenticated = () => {
  return Boolean(getAuthToken());
};

export const validateSession = async () => {
  const token = getAuthToken();

  if (!token) {
    clearAuth();
    return false;
  }

  setApiAuthHeader(token);

  try {
    await api.get("/protected-test");
    return true;
  } catch (error) {
    console.error("Session validation failed:", error);

    const status = error.response?.status;

    if (status === 401 || status === 403) {
      clearAuth();
      return false;
    }

    return true;
  }
};

export const logoutUser = () => {
  clearAuth();
};