const getClientIp = (req = {}) => {
  return (
    req.ip ||
    req.socket?.remoteAddress ||
    req.connection?.remoteAddress ||
    ""
  );
};

const buckets = new Map();

const toPositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const pruneExpiredBuckets = (now = Date.now()) => {
  if (buckets.size < 1000) return;

  for (const [key, bucket] of buckets.entries()) {
    if (!bucket || bucket.resetAt <= now) {
      buckets.delete(key);
    }
  }
};

const createRateLimiter = ({
  name = "request",
  windowMs = 60_000,
  max = 60,
  keyGenerator = (req) => getClientIp(req) || "unknown",
  message = "Too many requests. Please try again later.",
} = {}) => {
  const normalizedWindowMs = toPositiveInt(windowMs, 60_000);
  const normalizedMax = toPositiveInt(max, 60);

  return (req, res, next) => {
    const now = Date.now();
    pruneExpiredBuckets(now);

    const rawKey = String(keyGenerator(req) || "unknown");
    const key = `${name}:${rawKey}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      bucket = {
        count: 0,
        resetAt: now + normalizedWindowMs,
      };
    }

    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((bucket.resetAt - now) / 1000)
    );

    if (bucket.count >= normalizedMax) {
      res.setHeader("Retry-After", String(retryAfterSeconds));
      res.setHeader("RateLimit-Limit", String(normalizedMax));
      res.setHeader("RateLimit-Remaining", "0");
      res.setHeader("RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

      return res.status(429).json({
        success: false,
        message,
        retryAfterSeconds,
      });
    }

    bucket.count += 1;
    buckets.set(key, bucket);

    res.setHeader("RateLimit-Limit", String(normalizedMax));
    res.setHeader(
      "RateLimit-Remaining",
      String(Math.max(0, normalizedMax - bucket.count))
    );
    res.setHeader("RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));

    return next();
  };
};

const loginRateLimit = createRateLimiter({
  name: "auth-login",
  windowMs: toPositiveInt(process.env.AUTH_LOGIN_RATE_WINDOW_MS, 15 * 60 * 1000),
  max: toPositiveInt(process.env.AUTH_LOGIN_RATE_MAX, 30),
  keyGenerator: (req) => getClientIp(req) || "unknown",
  message: "Too many login requests. Please try again later.",
});

const loginPreviewRateLimit = createRateLimiter({
  name: "auth-login-preview",
  windowMs: toPositiveInt(process.env.AUTH_PREVIEW_RATE_WINDOW_MS, 5 * 60 * 1000),
  max: toPositiveInt(process.env.AUTH_PREVIEW_RATE_MAX, 20),
  keyGenerator: (req) => getClientIp(req) || "unknown",
  message: "Too many login preview requests. Please try again later.",
});

const posRemoteScanRateLimit = createRateLimiter({
  name: "pos-remote-scan",
  windowMs: toPositiveInt(process.env.POS_REMOTE_SCAN_RATE_WINDOW_MS, 60 * 1000),
  max: toPositiveInt(process.env.POS_REMOTE_SCAN_RATE_MAX, 120),
  keyGenerator: (req) =>
    `${getClientIp(req) || "unknown"}:${String(req.params?.sessionId || "unknown")}`,
  message: "Too many scanner requests. Please try again shortly.",
});

const resetRateLimitStore = () => {
  buckets.clear();
};

module.exports = {
  createRateLimiter,
  loginRateLimit,
  loginPreviewRateLimit,
  posRemoteScanRateLimit,
  resetRateLimitStore,
};
