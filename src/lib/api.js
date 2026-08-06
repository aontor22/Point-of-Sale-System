import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true,
});

export const getApiBaseUrl = () => String(import.meta.env.VITE_API_URL || "").replace(/\/+$/, "");

export const getApiOrigin = () => {
  const apiBaseUrl = getApiBaseUrl();

  if (!apiBaseUrl && typeof window !== "undefined") {
    return window.location.origin;
  }

  try {
    return new URL(apiBaseUrl, typeof window !== "undefined" ? window.location.origin : undefined).origin;
  } catch {
    return "";
  }
};

const encodeUploadPath = (value = "") =>
  String(value)
    .split("/")
    .map((part) => encodeURIComponent(part))
    .join("/");

export const resolveAssetUrl = (value, fallback = "", uploadFolder = "") => {
  if (!value || typeof value !== "string") return fallback;

  const rawPath = value.trim().replace(/\\/g, "/");
  if (!rawPath) return fallback;

  if (/^(https?:|data:|blob:)/i.test(rawPath)) return rawPath;

  if (rawPath.startsWith("//")) {
    const protocol = typeof window !== "undefined" ? window.location.protocol : "https:";
    return `${protocol}${rawPath}`;
  }

  const apiOrigin = getApiOrigin();

  const uploadIndex = rawPath.indexOf("/uploads/");
  if (uploadIndex >= 0) {
    const uploadPath = rawPath.slice(uploadIndex);
    return apiOrigin ? `${apiOrigin}${uploadPath}` : uploadPath;
  }

  if (rawPath.startsWith("uploads/")) {
    return apiOrigin ? `${apiOrigin}/${rawPath}` : `/${rawPath}`;
  }

  if (uploadFolder && /^[^/?#]+\.(png|jpe?g|webp|gif|svg|bmp|avif)([?#].*)?$/i.test(rawPath)) {
    const [filePath, suffix = ""] = rawPath.split(/(?=[?#])/, 2);
    const safePath = encodeUploadPath(filePath);
    return apiOrigin
      ? `${apiOrigin}/uploads/${uploadFolder}/${safePath}${suffix}`
      : `/uploads/${uploadFolder}/${safePath}${suffix}`;
  }

  return rawPath;
};

const MUTATION_METHODS = new Set(["post", "put", "patch", "delete"]);
const TOPBAR_REFRESH_PATHS = [
  "/topbar",
  "/products",
  "/stock",
  "/pos/orders",
  "/sales",
  "/purchases",
  "/users",
  "/roles",
];

const getRequestPath = (config = {}) => {
  const url = String(config.url || "");
  try {
    const parsed = new URL(url, config.baseURL || window.location.origin);
    return parsed.pathname.replace(/^\/api/, "");
  } catch {
    return url.split("?")[0].replace(/^\/api/, "");
  }
};

const shouldTriggerTopbarRefresh = (config = {}) => {
  const method = String(config.method || "get").toLowerCase();
  if (!MUTATION_METHODS.has(method)) return false;

  const path = getRequestPath(config);
  return TOPBAR_REFRESH_PATHS.some((prefix) => path.startsWith(prefix));
};

const triggerTopbarRefresh = (config = {}) => {
  if (typeof window === "undefined" || !shouldTriggerTopbarRefresh(config)) return;

  window.dispatchEvent(
    new CustomEvent("zensoft:topbar-refresh", {
      detail: {
        method: String(config.method || "").toUpperCase(),
        path: getRequestPath(config),
      },
    })
  );

  window.setTimeout(() => {
    window.dispatchEvent(new CustomEvent("zensoft:topbar-refresh"));
  }, 800);
};

api.interceptors.request.use((config) => {
  const path = getRequestPath(config);
  const method = String(config.method || "get").toLowerCase();
  const isPublicRemoteScan = method === "post" && /^\/pos\/scan-sessions\/[^/]+\/scans$/.test(path);

  if (isPublicRemoteScan) {
    delete config.headers.Authorization;
    config.withCredentials = false;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  } else {
    config.headers["Content-Type"] = "application/json";
  }

  if (method === "get" && /^\/pos\/scan-sessions\/[^/]+$/.test(path)) {
    config.headers["Cache-Control"] = "no-cache";
    config.headers.Pragma = "no-cache";
  }

  return config;
});

api.interceptors.response.use(
  (response) => {
    triggerTopbarRefresh(response.config);
    return response;
  },
  (error) => {
    if (
      error.response?.status === 503 &&
      error.response?.data?.code === "MAINTENANCE_MODE" &&
      typeof window !== "undefined"
    ) {
      const maintenance = {
        message: error.response?.data?.message || "The system is under maintenance.",
        endTime:
          error.response?.data?.data?.maintenanceEndTime ||
          error.response?.data?.maintenanceEndTime ||
          error.response?.data?.endTime ||
          "",
      };
      window.sessionStorage.setItem(
        "zensoft:maintenance",
        JSON.stringify(maintenance)
      );

      if (window.location.pathname !== "/maintenance") {
        window.location.replace("/maintenance");
      }
    }

    if (error.response?.status === 402 && typeof window !== "undefined") {
      const payload = {
        code: error.response?.data?.code || "SUBSCRIPTION_REQUIRED",
        message: error.response?.data?.message || "An active subscription is required.",
        subscription: error.response?.data?.data?.subscription || null,
      };
      window.sessionStorage.setItem("zensoft:subscription-block", JSON.stringify(payload));
      if (window.location.pathname !== "/subscription-required" && !window.__zensoftSubscriptionRedirecting) {
        window.__zensoftSubscriptionRedirecting = true;
        window.location.replace("/subscription-required");
      }
    }

    if (error.response?.status === 403 && ["PLAN_FEATURE_UNAVAILABLE", "PLAN_LIMIT_REACHED"].includes(error.response?.data?.code)) {
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("zensoft:plan-access-denied", {
          detail: error.response.data,
        }));
      }
    }

    if (error.response?.status === 401) {
      localStorage.removeItem("zensoft_pos_token");
      localStorage.removeItem("zensoft_pos_user");

      if (typeof window !== "undefined") {
        const path = window.location.pathname;
        const requestPath = getRequestPath(error.config || {});
        const isAuthCheck = requestPath === "/auth/me";

        if (!isAuthCheck && path !== "/login" && path !== "/logout" && !window.__zensoftAuthRedirecting) {
          window.__zensoftAuthRedirecting = true;
          window.location.replace("/login");
        }
      }
    }

    return Promise.reject(error);
  }
);

export default api;
