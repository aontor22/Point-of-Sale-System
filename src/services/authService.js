import api, { resolveAssetUrl } from "../lib/api";

export const TOKEN_KEY = "zensoft_pos_token";
export const USER_KEY = "zensoft_pos_user";

const setApiAuthHeader = (token) => {
  if (token) {
    api.defaults.headers.common.Authorization = `Bearer ${token}`;
  } else {
    delete api.defaults.headers.common.Authorization;
  }
};

const normalizeUser = (user = null) => {
  if (!user) return null;

  const permissions = Array.isArray(user.permissions)
    ? user.permissions
    : Array.isArray(user.role?.permissions)
      ? user.role.permissions
      : [];

  return {
    ...user,
    avatar: resolveAssetUrl(user.avatar || user.image || user.photo || "", user.avatar || "", "users"),
    permissions,
  };
};

export const saveAuth = ({ token, user }) => {
  if (!token) {
    throw new Error("Token not found in login response");
  }

  const normalizedUser = normalizeUser(user);

  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(normalizedUser));

  setApiAuthHeader(token);

  return normalizedUser;
};

export const getLoginUserPreview = async (email) => {
  const response = await api.get("/auth/login-preview", {
    params: { email },
  });

  return normalizeUser(response.data?.data?.user || response.data?.user || null);
};

export const loginUser = async (email, password) => {
  const response = await api.post("/auth/login", {
    email,
    password,
  });

  const token =
    response.data?.data?.token ||
    response.data?.token ||
    response.data?.accessToken ||
    response.data?.access_token;

  const user = response.data?.data?.user || response.data?.user || null;

  return saveAuth({ token, user });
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

export const getCurrentUserPermissions = () => {
  const user = getCurrentUser();

  if (!user) return [];

  if (Array.isArray(user.permissions)) return user.permissions;
  if (Array.isArray(user.role?.permissions)) return user.role.permissions;

  return [];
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
    const response = await api.get("/auth/me");
    const user = response.data?.data?.user || response.data?.user || null;

    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(normalizeUser(user)));
    }

    return true;
  } catch (error) {
    const status = error.response?.status;

    if (status === 401) {
      clearAuth();
      return false;
    }

    return true;
  }
};

export const logoutUser = () => {
  clearAuth();
};
