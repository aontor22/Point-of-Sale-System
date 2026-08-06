const errorMiddleware = (err, req, res, next) => {
  console.error(err);

  const statusCode = err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === "production";
  const isUnexpectedServerError = statusCode >= 500;

  const payload = {
    success: false,
    message:
      isProduction && isUnexpectedServerError
        ? "Internal Server Error"
        : err.message || "Internal Server Error",
  };

  if (statusCode < 500 && typeof err.code === "string" && err.code.trim()) {
    payload.code = err.code.trim();
  }
  if (statusCode < 500 && err.data && typeof err.data === "object") {
    payload.data = err.data;
  }

  res.status(statusCode).json(payload);
};

module.exports = { errorMiddleware };
