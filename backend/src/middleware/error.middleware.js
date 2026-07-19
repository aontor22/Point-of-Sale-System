const errorMiddleware = (err, req, res, next) => {
  console.error(err);

  const statusCode = err.statusCode || 500;
  const isProduction = process.env.NODE_ENV === "production";
  const isUnexpectedServerError = statusCode >= 500;

  res.status(statusCode).json({
    success: false,
    message:
      isProduction && isUnexpectedServerError
        ? "Internal Server Error"
        : err.message || "Internal Server Error",
  });
};

module.exports = { errorMiddleware };
