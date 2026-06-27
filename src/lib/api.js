import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
});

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
  } catch (_error) {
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
  const token = localStorage.getItem("zensoft_pos_token");

  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }

  if (config.data instanceof FormData) {
    delete config.headers["Content-Type"];
  } else {
    config.headers["Content-Type"] = "application/json";
  }

  return config;
});

api.interceptors.response.use(
  (response) => {
    triggerTopbarRefresh(response.config);
    return response;
  },
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem("zensoft_pos_token");
      localStorage.removeItem("zensoft_pos_user");
      window.location.href = "/logout";
    }

    return Promise.reject(error);
  }
);

export default api;
