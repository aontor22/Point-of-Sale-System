const crypto = require("crypto");

const getSafeErrorSummary = (err, req, errorId) => ({
  errorId,
  name: String(err?.name || "Error"),
  code: typeof err?.code === "string" ? err.code : undefined,
  statusCode: Number(err?.statusCode || 500),
  method: req?.method || undefined,
  path: String(req?.originalUrl || req?.url || "").split("?")[0] || undefined,
  message: String(err?.message || "Internal Server Error").slice(0, 500),
});

const errorMiddleware = (err, req, res, next) => {
  const statusCode = Number(err?.statusCode || 500);
  const isProduction = process.env.NODE_ENV === "production";
  const isUnexpectedServerError = statusCode >= 500;
  const canExposeOperationalError = err && err.expose === true;
  const canExposeDetails =
    !isProduction || !isUnexpectedServerError || canExposeOperationalError;
  const errorId = crypto.randomUUID();

  if (isProduction) {
    // Hosted logs should contain enough information to correlate a failure but
    // must not serialize Prisma internals, request bodies, credentials or stack
    // objects that may carry customer data.
    console.error("Unhandled request error", getSafeErrorSummary(err, req, errorId));
  } else {
    console.error(err);
  }

  const payload = {
    success: false,
    message: canExposeDetails
      ? err?.message || "Internal Server Error"
      : "Internal Server Error",
  };

  if (isUnexpectedServerError) {
    payload.errorId = errorId;
  }

  if (typeof err?.code === "string" && err.code.trim() && canExposeDetails) {
    payload.code = err.code.trim();
  }
  if (err?.data && typeof err.data === "object" && canExposeDetails) {
    payload.data = err.data;
  }

  return res.status(statusCode).json(payload);
};

module.exports = { errorMiddleware };
