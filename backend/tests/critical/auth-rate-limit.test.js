"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const { createResponse, createNext } = require("../helpers/httpMocks");
const {
  createRateLimiter,
  resetRateLimitStore,
} = require("../../src/middleware/rateLimit.middleware");

test("rate limiter allows requests up to the configured maximum", () => {
  resetRateLimitStore();

  const limiter = createRateLimiter({
    name: "test-allow",
    windowMs: 60_000,
    max: 2,
    keyGenerator: () => "client-a",
  });

  for (let index = 0; index < 2; index += 1) {
    const res = createResponse();
    const next = createNext();

    limiter({}, res, next);

    assert.equal(res.statusCode, 200);
    assert.equal(next.calls.length, 1);
  }
});

test("rate limiter returns 429 and Retry-After after the limit", () => {
  resetRateLimitStore();

  const limiter = createRateLimiter({
    name: "test-block",
    windowMs: 60_000,
    max: 1,
    keyGenerator: () => "client-a",
    message: "Rate limit reached",
  });

  const firstResponse = createResponse();
  const firstNext = createNext();
  limiter({}, firstResponse, firstNext);

  const blockedResponse = createResponse();
  const blockedNext = createNext();
  limiter({}, blockedResponse, blockedNext);

  assert.equal(firstNext.calls.length, 1);
  assert.equal(blockedNext.calls.length, 0);
  assert.equal(blockedResponse.statusCode, 429);
  assert.equal(blockedResponse.body.message, "Rate limit reached");
  assert.ok(Number(blockedResponse.headers["retry-after"]) > 0);
  assert.equal(blockedResponse.headers["ratelimit-remaining"], "0");
});

test("default client key ignores a spoofed X-Forwarded-For header", () => {
  resetRateLimitStore();

  const limiter = createRateLimiter({
    name: "test-forwarded-for",
    windowMs: 60_000,
    max: 1,
  });

  limiter(
    { ip: "203.0.113.10", headers: { "x-forwarded-for": "198.51.100.1" } },
    createResponse(),
    createNext()
  );

  const blockedResponse = createResponse();
  const blockedNext = createNext();
  limiter(
    { ip: "203.0.113.10", headers: { "x-forwarded-for": "198.51.100.2" } },
    blockedResponse,
    blockedNext
  );

  assert.equal(blockedResponse.statusCode, 429);
  assert.equal(blockedNext.calls.length, 0);
});
