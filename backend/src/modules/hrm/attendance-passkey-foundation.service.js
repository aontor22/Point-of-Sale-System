"use strict";

const { randomBytes, createHash } = require("node:crypto");

const CHALLENGE_TTL_MS = 5 * 60 * 1000;
const PURPOSES = new Set(["REGISTER", "CHECK_IN", "CHECK_OUT"]);

function parseExactOrigin(value, allowLocal) {
  const url = new URL(value);
  if (value !== url.origin || url.username || url.password ||
      (url.protocol !== "https:" && !(allowLocal && url.protocol === "http:" && url.hostname === "localhost"))) {
    throw new Error("Attendance passkey origin must be an exact HTTPS origin (localhost HTTP only in development).");
  }
  return url;
}

// Read only explicit server-side configuration; never infer RP ID from a request.
function getAttendancePasskeyConfig(env = process.env) {
  const flag = String(env.ATTENDANCE_PASSKEY_ENABLED || "false").trim().toLowerCase();
  if (flag === "false" || flag === "0") return Object.freeze({ enabled: false });
  if (flag !== "true" && flag !== "1") throw new Error("Invalid attendance passkey enable flag.");
  const origin = String(env.ATTENDANCE_PASSKEY_ORIGIN || "").trim();
  const rpId = String(env.ATTENDANCE_PASSKEY_RP_ID || "").trim();
  const allowLocal = env.NODE_ENV === "development" || env.NODE_ENV === "test";
  const url = parseExactOrigin(origin, allowLocal);
  if (rpId !== url.hostname || !/^(?:localhost|[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?)$/.test(rpId) || rpId.length > 253 ||
      (rpId !== "localhost" && (!rpId.includes(".") || /^\d+(?:\.\d+){3}$/.test(rpId))) ||
      (!allowLocal && rpId === "localhost")) {
    throw new Error("Attendance passkey RP ID must equal the configured frontend hostname.");
  }
  const trusted = [env.FRONTEND_URL, env.FRONTEND_URLS].filter(Boolean)
    .flatMap(v => String(v).split(",")).map(v => v.trim());
  if (!(allowLocal && origin === "http://localhost:5173") && !trusted.includes(origin)) {
    throw new Error("Attendance passkey origin is not a configured trusted frontend origin.");
  }
  return Object.freeze({ enabled: true, origin, rpId, userVerification: "required", challengeTtlMs: CHALLENGE_TTL_MS });
}

function digestAttendanceChallenge(challenge) {
  if (typeof challenge !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(challenge) ||
      Buffer.from(challenge, "base64url").toString("base64url") !== challenge) {
    throw new Error("Invalid attendance challenge encoding.");
  }
  return createHash("sha256").update(challenge, "ascii").digest("hex");
}

function createAttendanceChallenge({ config, companyId, userId, employeeId, authVersion, purpose, workDate = null }, now = new Date()) {
  if (!config?.enabled || !config.origin || !config.rpId) throw new Error("Attendance passkeys are disabled.");
  if (![companyId, userId, employeeId].every(v => typeof v === "string" && v.trim().length > 0) ||
      !Number.isSafeInteger(authVersion) || authVersion < 0 || authVersion > 2147483647 || !PURPOSES.has(purpose)) {
    throw new Error("Invalid attendance challenge owner or purpose.");
  }
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new Error("Invalid server time.");
  let date = null;
  if (purpose === "REGISTER") {
    if (workDate !== null) throw new Error("Registration cannot have a work date.");
  } else {
    if (typeof workDate !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(workDate)) throw new Error("A valid work date is required.");
    date = new Date(`${workDate}T00:00:00.000Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== workDate || workDate.startsWith("0000")) throw new Error("A valid work date is required.");
  }
  const challenge = randomBytes(32).toString("base64url");
  return {
    challenge,
    record: {
      companyId, userId, employeeId, authVersion, purpose,
      challengeDigest: digestAttendanceChallenge(challenge),
      rpId: config.rpId, origin: config.origin, workDate: date,
      createdAt: new Date(now.getTime()), expiresAt: new Date(now.getTime() + CHALLENGE_TTL_MS),
    },
  };
}

// This is not signature verification or replay protection. Later endpoints must
// use a maintained WebAuthn verifier and atomically claim the matching DB record.
module.exports = { CHALLENGE_TTL_MS, getAttendancePasskeyConfig, digestAttendanceChallenge, createAttendanceChallenge };
