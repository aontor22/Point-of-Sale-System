const swaggerUi = require("swagger-ui-express");
const swaggerSpec = require("./config/swagger");

const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const helmet = require("helmet");
const morgan = require("morgan");
const path = require("path");

const routes = require("./routes");
const { autoNotificationMiddleware } = require("./middleware/autoNotification.middleware");
const { auditLogMiddleware } = require("./middleware/auditLog.middleware");
const { errorMiddleware } = require("./middleware/error.middleware");
const { requireTrustedOrigin } = require("./middleware/auth.middleware");
const { getTrustedOrigins, normalizeOrigin } = require("./config/security");

const app = express();

const parseTrustProxy = (value) => {
  if (value === undefined || value === null || String(value).trim() === "") {
    return false;
  }

  const normalized = String(value).trim().toLowerCase();
  if (["false", "off", "no", "0"].includes(normalized)) return false;
  if (["true", "on", "yes"].includes(normalized)) return true;

  const hops = Number.parseInt(normalized, 10);
  return Number.isFinite(hops) && hops > 0 ? hops : false;
};

// Client IPs must only come from reverse proxies explicitly trusted by the
// deployment. Render deployments normally use TRUST_PROXY_HOPS=1.
app.set("trust proxy", parseTrustProxy(process.env.TRUST_PROXY_HOPS));

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

const corsOptions = {
  origin(origin, callback) {
    // Server-to-server requests, health probes and same-process tools may not
    // send an Origin header. Browser origins must be explicitly trusted.
    if (!origin) return callback(null, true);

    const normalized = normalizeOrigin(origin);
    return callback(null, Boolean(normalized && getTrustedOrigins().has(normalized)));
  },
  credentials: true,
  methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Authorization", "Content-Type", "Cache-Control", "Pragma"],
  maxAge: 600,
};

app.use(cors(corsOptions));

app.use(cookieParser());
app.use(requireTrustedOrigin);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Never log query strings in access logs. Authentication preview historically
// accepted an email query parameter, and other filters may contain customer or
// business data that should not be copied into hosted log retention.
morgan.token("safe-url", (req) => String(req.originalUrl || req.url || "/").split("?")[0]);
const accessLogFormat = ':method :safe-url :status :res[content-length] - :response-time ms';
app.use(
  morgan(accessLogFormat, {
    skip: (req) =>
      process.env.NODE_ENV === "production" &&
      String(req.originalUrl || req.url || "").startsWith("/api/health"),
  })
);
app.use(autoNotificationMiddleware);
app.use(auditLogMiddleware);

app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"), {
    dotfiles: "deny",
    index: false,
    setHeaders: (res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
      res.setHeader("X-Content-Type-Options", "nosniff");
    },
  })
);

app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Zensoft POS Backend API is running",
  });
});

const apiDocsEnabled =
  process.env.NODE_ENV !== "production" ||
  ["1", "true", "yes", "on"].includes(
    String(process.env.ENABLE_API_DOCS || "").trim().toLowerCase()
  );

if (apiDocsEnabled) {
  app.get("/api/docs.json", (req, res) => {
    res.json(swaggerSpec);
  });

  app.use("/api/docs", swaggerUi.serve, swaggerUi.setup(swaggerSpec));
}
app.use("/api", routes);

app.use(errorMiddleware);

module.exports = app;
