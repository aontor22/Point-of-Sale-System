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

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    credentials: true,
  })
);

app.use(cookieParser());
app.use(requireTrustedOrigin);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));
app.use(morgan("dev"));
app.use(autoNotificationMiddleware);
app.use(auditLogMiddleware);

app.use(
  "/uploads",
  express.static(path.join(process.cwd(), "uploads"), {
    setHeaders: (res) => {
      res.setHeader("Access-Control-Allow-Origin", "*");
      res.setHeader("Cross-Origin-Resource-Policy", "cross-origin");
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
