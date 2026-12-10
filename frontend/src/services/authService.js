import api, { resolveAssetUrl } from "../lib/api";

export const TOKEN_KEY = "zensoft_pos_token";
export const USER_KEY = "zensoft_pos_user";

const SESSION_VALIDATION_TIMEOUT_MS = 7000;
const LOGIN_PREVIEW_TIMEOUT_MS = 5000;
const LOGIN_REQUEST_TIMEOUT_MS = 20000;

const normalizeTimeout = (value, fallback) => {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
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
    window.dispatchEvent(new CustomEvent("zensoft:auth-changed", {
      detail: { authenticated: Boolean(normalizedUser), user: normalizedUser },
    }));
  }

  return normalizedUser;
};

export const getLoginUserPreview = async (email) => {
  const response = await api.get("/auth/login-preview", {
    params: { email },
    timeout: LOGIN_PREVIEW_TIMEOUT_MS,
  });

  return normalizeUser(response.data?.data?.user || response.data?.user || null);
};

export const loginUser = async (email, password) => {
  const response = await api.post(
    "/auth/login",
    { email, password },
    { timeout: LOGIN_REQUEST_TIMEOUT_MS }
  );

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
    window.dispatchEvent(new CustomEvent("zensoft:auth-changed", {
      detail: { authenticated: false, user: null },
    }));
  }
  delete api.defaults.headers.common.Authorization;
};

const AUTH_FREE_ROUTES = new Set([
  "/",
  "/privacy-policy",
  "/terms-of-service",
  "/login",
  "/logout",
  "/coming-soon",
  "/maintenance",
  "/subscription-required",
]);

export const isAuthFreeRoute = (pathname = typeof window !== "undefined" ? window.location.pathname : "") => {
  const normalizedPath = String(pathname || "/").replace(/\/+$/, "") || "/";
  return AUTH_FREE_ROUTES.has(normalizedPath) || normalizedPath.startsWith("/pos/remote-scanner/");
};

export const isAuthenticated = () => {
  return Boolean(getCurrentUser());
};

export const validateSession = async ({
  allowCachedOnNetworkError = true,
  timeoutMs = SESSION_VALIDATION_TIMEOUT_MS,
  signal,
} = {}) => {
  try {
    const response = await api.get("/auth/me", {
      timeout: normalizeTimeout(timeoutMs, SESSION_VALIDATION_TIMEOUT_MS),
      ...(signal ? { signal } : {}),
    });
    const user = response.data?.data?.user || response.data?.user || null;

    if (user) {
      saveAuth({ user });
    }

    return Boolean(user);
  } catch (error) {
    const status = error.response?.status;

    if (signal?.aborted || error.code === "ERR_CANCELED") {
      return false;
    }

    if (status === 401 || status === 403 || status === 404) {
      clearAuth();
      return false;
    }

    if (status === 402 || (status && status < 500)) {
      return false;
    }

    // Protected routes may keep the existing offline-friendly behavior, but
    // public routes can opt out so a slow or unavailable API never blocks the
    // login form behind the session loader.
    return allowCachedOnNetworkError ? Boolean(getCurrentUser()) : false;
  }
};

export const logoutUser = async () => {
  try {
    await api.post("/auth/logout");
  } finally {
    clearAuth();
  }
};
