const errorMiddleware = (err, req, res, next) => {
  console.error(err);

  const statusCode = err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === "production";
  const isUnexpectedServerError = statusCode >= 500;
  const canExposeOperationalError = err.expose === true;
  const canExposeDetails = !isProduction || !isUnexpectedServerError || canExposeOperationalError;

  const payload = {
    success: false,
    message: canExposeDetails
      ? err.message || "Internal Server Error"
      : "Internal Server Error",
  };

  if (typeof err.code === "string" && err.code.trim() && canExposeDetails) {
    payload.code = err.code.trim();
  }
  if (err.data && typeof err.data === "object" && canExposeDetails) {
    payload.data = err.data;
  }

  res.status(statusCode).json(payload);
};

module.exports = { errorMiddleware };
