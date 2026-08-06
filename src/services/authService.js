import api, { resolveAssetUrl } from "../lib/api";

export const TOKEN_KEY = "zensoft_pos_token";
export const USER_KEY = "zensoft_pos_user";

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

export const saveAuth = ({ user }) => {
  const normalizedUser = normalizeUser(user);

  if (normalizedUser) {
    localStorage.setItem(USER_KEY, JSON.stringify(normalizedUser));
  } else {
    localStorage.removeItem(USER_KEY);
  }

  // Remove tokens left by older builds. Authentication now lives only in the
  // server-issued HttpOnly cookie and cannot be read by frontend JavaScript.
  localStorage.removeItem(TOKEN_KEY);

  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem("zensoft:subscription-block");
    window.__zensoftSubscriptionRedirecting = false;
    window.dispatchEvent(new CustomEvent("zensoft:subscription-updated", {
      detail: normalizedUser?.subscription || null,
    }));
  }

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

  const user = response.data?.data?.user || response.data?.user || null;

  return saveAuth({ user });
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
  if (typeof window !== "undefined") {
    window.sessionStorage.removeItem("zensoft:subscription-block");
    window.__zensoftSubscriptionRedirecting = false;
    window.dispatchEvent(new CustomEvent("zensoft:subscription-updated", { detail: null }));
  }
  delete api.defaults.headers.common.Authorization;
};

export const isAuthenticated = () => {
  return Boolean(getCurrentUser());
};

export const validateSession = async () => {
  try {
    const response = await api.get("/auth/me");
    const user = response.data?.data?.user || response.data?.user || null;

    if (user) {
      saveAuth({ user });
    }

    return Boolean(user);
  } catch (error) {
    const status = error.response?.status;

    if (status === 401) {
      clearAuth();
      return false;
    }

    if (status === 402) {
      return false;
    }

    // Keep the existing offline-friendly behavior: a temporary network error
    // does not destroy the cached user profile or block the offline POS UI.
    return Boolean(getCurrentUser());
  }
};

export const logoutUser = async () => {
  try {
    await api.post("/auth/logout");
  } finally {
    clearAuth();
  }
};
