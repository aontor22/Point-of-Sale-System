"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { getAttendancePasskeyConfig, digestAttendanceChallenge, createAttendanceChallenge, CHALLENGE_TTL_MS } = require("../../src/modules/hrm/attendance-passkey-foundation.service");
const origin = "https://pos.example.com";
const env = { NODE_ENV: "production", ATTENDANCE_PASSKEY_ENABLED: "true", ATTENDANCE_PASSKEY_ORIGIN: origin, ATTENDANCE_PASSKEY_RP_ID: "pos.example.com", FRONTEND_URL: origin };
const config = getAttendancePasskeyConfig(env);
const owner = { config, companyId: "company-a", userId: "user-a", employeeId: "employee-a", authVersion: 0, purpose: "REGISTER" };
const now = new Date("2026-12-02T03:00:00.000Z");
test("attendance passkeys default to disabled and invalid enable flag fails closed", () => {
  assert.deepEqual(getAttendancePasskeyConfig({}), { enabled: false });
  assert.deepEqual(getAttendancePasskeyConfig({ ...env, ATTENDANCE_PASSKEY_ENABLED: "false" }), { enabled: false });
  assert.throws(() => getAttendancePasskeyConfig({ ...env, ATTENDANCE_PASSKEY_ENABLED: "tru" }));
});
test("explicit trusted HTTPS frontend config requires device user verification", () => {
  assert.deepEqual(config, { enabled: true, origin, rpId: "pos.example.com", userVerification: "required", challengeTtlMs: 300000 });
  assert.ok(Object.isFrozen(config));
});
test("production rejects untrusted, non-HTTPS, wildcard, path and mismatched RP configurations", () => {
  for (const change of [ { FRONTEND_URL: "https://other.example.com" }, { ATTENDANCE_PASSKEY_RP_ID: "example.com" }, { ATTENDANCE_PASSKEY_RP_ID: "*.example.com" }, { ATTENDANCE_PASSKEY_ORIGIN: origin + "/path" }, { ATTENDANCE_PASSKEY_ORIGIN: "http://pos.example.com", FRONTEND_URL: "http://pos.example.com" }, { ATTENDANCE_PASSKEY_ORIGIN: "https://user@pos.example.com" }, { ATTENDANCE_PASSKEY_ORIGIN: "https://localhost", ATTENDANCE_PASSKEY_RP_ID: "localhost", FRONTEND_URL: "https://localhost" } ]) assert.throws(() => getAttendancePasskeyConfig({ ...env, ...change }));
});
test("local development origin is allowed only with explicit local RP ID", () => {
  const local = { ...env, NODE_ENV: "development", ATTENDANCE_PASSKEY_ORIGIN: "http://localhost:5173", ATTENDANCE_PASSKEY_RP_ID: "localhost" };
  assert.equal(getAttendancePasskeyConfig(local).rpId, "localhost");
  assert.throws(() => getAttendancePasskeyConfig({ ...local, NODE_ENV: "production" }));
});
test("challenge is random canonical base64url and only a digest is stored with five-minute TTL", () => {
  const a = createAttendanceChallenge(owner, now), b = createAttendanceChallenge(owner, now);
  assert.notEqual(a.challenge, b.challenge);
  assert.equal(Buffer.from(a.challenge, "base64url").length, 32);
  assert.equal(a.record.challengeDigest, digestAttendanceChallenge(a.challenge));
  assert.equal(a.record.challengeDigest.length, 64);
  assert.equal(a.record.challenge, undefined);
  assert.equal(a.record.expiresAt - a.record.createdAt, CHALLENGE_TTL_MS);
  assert.equal(a.record.workDate, null);
  assert.equal(a.record.companyId, owner.companyId);
  assert.equal(a.record.authVersion, 0);
});
test("check-in and checkout are bound to distinct purposes and explicit calendar date", () => {
  for (const purpose of ["CHECK_IN", "CHECK_OUT"]) {
    const a = createAttendanceChallenge({ ...owner, purpose, workDate: "2026-12-02" }, now);
    assert.equal(a.record.purpose, purpose);
    assert.equal(a.record.workDate.toISOString(), "2026-12-02T00:00:00.000Z");
    assert.equal(a.record.origin, origin);
  }
  for (const workDate of [null, "2026-02-30", "2026-12-02T00:00:00Z", "0000-01-01"]) assert.throws(() => createAttendanceChallenge({ ...owner, purpose: "CHECK_IN", workDate }, now));
  assert.throws(() => createAttendanceChallenge({ ...owner, workDate: "2026-12-02" }, now));
});
test("invalid owner, auth version, purpose, clock or disabled config cannot issue a challenge", () => {
  for (const change of [{ companyId: "" }, { userId: null }, { employeeId: " " }, { authVersion: -1 }, { authVersion: 1.5 }, { purpose: "LOGIN" }, { config: { enabled: false } }]) assert.throws(() => createAttendanceChallenge({ ...owner, ...change }, now));
  assert.throws(() => createAttendanceChallenge(owner, new Date(NaN)));
});
test("challenge digest rejects malformed and noncanonical encodings", () => {
  for (const value of [null, "x", "A".repeat(43) + "=", "A".repeat(42) + "B", "!".repeat(43)]) assert.throws(() => digestAttendanceChallenge(value));
});
