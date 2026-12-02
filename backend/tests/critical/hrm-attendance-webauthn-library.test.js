"use strict";

// Local synthetic authenticator fixture only. Production verification must be
// performed by SimpleWebAuthn; this code is never used by an HTTP endpoint.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { createHash, generateKeyPairSync, randomBytes, sign } = require("node:crypto");
const { generateRegistrationOptions, verifyRegistrationResponse,
  generateAuthenticationOptions, verifyAuthenticationResponse } = require("@simplewebauthn/server");
const { digestAttendanceChallenge, createAttendanceChallenge, getAttendancePasskeyConfig } = require("../../src/modules/hrm/attendance-passkey-foundation.service");

const origin = "https://attendance.example.test";
const rpID = "attendance.example.test";
const config = getAttendancePasskeyConfig({ NODE_ENV: "test", FRONTEND_URL: origin,
  ATTENDANCE_PASSKEY_ENABLED: "true", ATTENDANCE_PASSKEY_ORIGIN: origin, ATTENDANCE_PASSKEY_RP_ID: rpID });
const owner = { config, companyId: "qa-company", userId: "qa-user", employeeId: "qa-employee", authVersion: 0 };
const sha = bytes => createHash("sha256").update(bytes).digest();
const b64 = bytes => Buffer.from(bytes).toString("base64url");

// Tiny CBOR encoder for this bounded test fixture (not a production parser).
function head(major, n) {
  assert.ok(Number.isInteger(n) && n >= 0 && n <= 65535);
  if (n < 24) return Buffer.from([(major << 5) | n]);
  if (n <= 255) return Buffer.from([(major << 5) | 24, n]);
  const out = Buffer.alloc(3); out[0] = (major << 5) | 25; out.writeUInt16BE(n, 1); return out;
}
function cbor(v) {
  if (Number.isInteger(v)) return v >= 0 ? head(0, v) : head(1, -1 - v);
  if (Buffer.isBuffer(v)) return Buffer.concat([head(2, v.length), v]);
  if (typeof v === "string") { const bytes = Buffer.from(v); return Buffer.concat([head(3, bytes.length), bytes]); }
  if (v instanceof Map) return Buffer.concat([head(5, v.size), ...Array.from(v, ([k, value]) => Buffer.concat([cbor(k), cbor(value)]))]);
  throw new Error("Unsupported fixture CBOR value");
}
function authHeader(flags, counter, rp = rpID) {
  const count = Buffer.alloc(4); count.writeUInt32BE(counter);
  return Buffer.concat([sha(rp), Buffer.from([flags]), count]);
}
function clientData(type, challenge, website = origin) {
  return Buffer.from(JSON.stringify({ type, challenge, origin: website, crossOrigin: false }));
}
function matchDigest(record) {
  return value => {
    try { return digestAttendanceChallenge(value) === record.challengeDigest; } catch { return false; }
  };
}
async function registrationFixture({ uv = true, website = origin, rp = rpID, issuedChallenge = null } = {}) {
  const { publicKey, privateKey } = generateKeyPairSync("ec", { namedCurve: "prime256v1" });
  const jwk = publicKey.export({ format: "jwk" });
  const id = randomBytes(32);
  const len = Buffer.alloc(2); len.writeUInt16BE(id.length);
  const cose = cbor(new Map([[1, 2], [3, -7], [-1, 1], [-2, Buffer.from(jwk.x, "base64url")], [-3, Buffer.from(jwk.y, "base64url")]]));
  const issued = issuedChallenge || createAttendanceChallenge({ ...owner, purpose: "REGISTER" });
  const options = await generateRegistrationOptions({ rpName: "Zensoft QA", rpID,
    userName: "qa-user", userID: sha("qa-user"), challenge: Buffer.from(issued.challenge, "base64url"),
    attestationType: "none", authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
    supportedAlgorithmIDs: [-7], timeout: 60000 });
  assert.equal(options.challenge, issued.challenge);
  assert.equal(options.authenticatorSelection.userVerification, "required");
  const authData = Buffer.concat([authHeader(uv ? 0x45 : 0x41, 0, rp), Buffer.alloc(16), len, id, cose]);
  const attestation = cbor(new Map([["fmt", "none"], ["attStmt", new Map()], ["authData", authData]]));
  const response = { id: b64(id), rawId: b64(id), type: "public-key", clientExtensionResults: {},
    response: { clientDataJSON: b64(clientData("webauthn.create", options.challenge, website)),
      attestationObject: b64(attestation), transports: ["internal"] } };
  return { options, issued, response, privateKey, cose };
}
async function verifyRegistration(fixture, overrides = {}) {
  return verifyRegistrationResponse({ response: fixture.response, expectedChallenge: matchDigest(fixture.issued.record),
    expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true, ...overrides });
}
async function assertionFixture({ uv = true, website = origin, rp = rpID, counter = 1, wrongKey = false } = {}) {
  const reg = await registrationFixture();
  const verification = await verifyRegistration(reg);
  assert.equal(verification.verified, true);
  const credential = verification.registrationInfo.credential;
  const issued = createAttendanceChallenge({ ...owner, purpose: "CHECK_IN", workDate: "2026-12-02" });
  const options = await generateAuthenticationOptions({ rpID, challenge: Buffer.from(issued.challenge, "base64url"),
    allowCredentials: [{ id: credential.id }], userVerification: "required", timeout: 60000 });
  assert.equal(options.challenge, issued.challenge);
  assert.equal(options.userVerification, "required");
  const client = clientData("webauthn.get", options.challenge, website);
  const data = authHeader(uv ? 0x05 : 0x01, counter, rp);
  const key = wrongKey ? generateKeyPairSync("ec", { namedCurve: "prime256v1" }).privateKey : reg.privateKey;
  const signature = sign("sha256", Buffer.concat([data, sha(client)]), key);
  const response = { id: credential.id, rawId: credential.id, type: "public-key", clientExtensionResults: {},
    response: { clientDataJSON: b64(client), authenticatorData: b64(data), signature: b64(signature), userHandle: reg.options.user.id } };
  return { credential, response, issued };
}
async function verifyAssertion(fixture, overrides = {}) {
  return verifyAuthenticationResponse({ response: fixture.response, expectedChallenge: matchDigest(fixture.issued.record),
    expectedOrigin: origin, expectedRPID: rpID, credential: fixture.credential, requireUserVerification: true, ...overrides });
}
// Some verifier failures throw; others return verified:false. Both are denial.
async function denied(operation) {
  let result;
  try { result = await operation(); } catch (error) { assert.ok(error instanceof Error); return; }
  assert.equal(result.verified, false);
}

test("real WebAuthn library registers a synthetic ES256 credential against the stored challenge digest", async () => {
  const f = await registrationFixture(); const result = await verifyRegistration(f);
  assert.equal(result.verified, true);
  assert.equal(result.registrationInfo.credential.id, f.response.id);
  assert.deepEqual(Buffer.from(result.registrationInfo.credential.publicKey), f.cose);
  assert.equal(result.registrationInfo.credential.counter, 0);
});
test("real registration rejects an incorrect challenge digest", async () => {
  const f = await registrationFixture();
  await denied(() => verifyRegistration(f, { expectedChallenge: matchDigest({ challengeDigest: "0".repeat(64) }) }));
});
test("real registration rejects absent user verification", async () => {
  const f = await registrationFixture({ uv: false }); await denied(() => verifyRegistration(f));
});
test("real WebAuthn assertion verifies a valid ES256 signature and advances the counter", async () => {
  const f = await assertionFixture(); const result = await verifyAssertion(f);
  assert.equal(result.verified, true); assert.equal(result.authenticationInfo.newCounter, 1);
});
test("real assertion rejects a signature from a different key", async () => {
  const f = await assertionFixture({ wrongKey: true }); await denied(() => verifyAssertion(f));
});
test("real assertion rejects wrong origin and RP ID independently", async () => {
  const f = await assertionFixture({ website: "https://other.example.test" }); await denied(() => verifyAssertion(f));
  const other = await assertionFixture({ rp: "other.example.test" }); await denied(() => verifyAssertion(other));
});
test("real assertion rejects absent user verification and wrong challenge independently", async () => {
  const f = await assertionFixture({ uv: false }); await denied(() => verifyAssertion(f));
  const other = await assertionFixture();
  await denied(() => verifyAssertion(other, { expectedChallenge: matchDigest({ challengeDigest: "0".repeat(64) }) }));
});
test("real assertion rejects non-increasing nonzero counters", async () => {
  const f = await assertionFixture();
  await denied(() => verifyAssertion(f, { credential: { ...f.credential, counter: 1 } }));
});


test("registration service integrates real WebAuthn options and verification with a one-use challenge", async () => {
  const { createRegistrationService } = require("../../src/modules/hrm/attendance-passkey-registration.service");
  const session = { id: owner.userId, companyId: owner.companyId, employeeId: owner.employeeId, authVersion: owner.authVersion, roleType: "CASHIER" };
  let challenge, credential;
  const db = {
    $queryRaw: async () => [{ id: session.id }],
    user: { findFirst: async () => ({ email: "qa@example.test", fullName: "QA", password: "test-hash", roleType: "CASHIER", company: { status: true }, employee: { companyId: owner.companyId, status: "ACTIVE" } }) },
    attendancePasskeyChallenge: {
      deleteMany: async () => ({ count: 0 }), count: async () => 0,
      create: async ({data}) => (challenge = { id: "qa-challenge", consumedAt: null, ...data }),
      findFirst: async () => challenge?.consumedAt ? null : challenge,
      updateMany: async ({where,data}) => {
        if (challenge.consumedAt || where.challengeDigest !== challenge.challengeDigest) return { count: 0 };
        Object.assign(challenge, data); return { count: 1 };
      },
    },
    attendancePasskey: {
      findMany: async () => [], count: async () => credential ? 1 : 0,
      create: async ({data,select}) => { credential = {id:"qa-passkey",...data}; return Object.fromEntries(Object.keys(select).map(key => [key, credential[key]])); },
    },
    $transaction: async fn => fn(db),
  };
  const service = createRegistrationService({db, webauthn: {generateRegistrationOptions, verifyRegistrationResponse},
    comparePassword: async (password, hash) => password === "qa-password" && hash === "test-hash",
    env: {NODE_ENV:"test", FRONTEND_URL:origin, ATTENDANCE_PASSKEY_ENABLED:"true", ATTENDANCE_PASSKEY_ORIGIN:origin, ATTENDANCE_PASSKEY_RP_ID:rpID}});
  const issued = await service.options({session, origin, password:"qa-password"});
  assert.equal(issued.options.authenticatorSelection.userVerification, "required");
  const fixture = await registrationFixture({issuedChallenge: {challenge:issued.options.challenge, record:challenge}});
  const payload = {session, origin, challengeId:issued.challengeId, response:fixture.response};
  const saved = await service.verify(payload);
  assert.equal(saved.id, "qa-passkey");
  assert.equal(credential.credentialId, fixture.response.id);
  assert.deepEqual(Buffer.from(credential.publicKey), fixture.cose);
  assert.equal(credential.signCount, 0n);
  assert.ok(challenge.consumedAt instanceof Date);
  await assert.rejects(() => service.verify(payload), error => error.statusCode === 409);
});

test("real WebAuthn signatures drive server-time check-in and checkout with challenge and counter persistence", async () => {
  const { fixture, workDate, session } = require("../helpers/attendancePunchFixture");
  const reg = await registrationFixture();
  const verified = await verifyRegistration(reg);
  assert.equal(verified.verified, true);
  const info = verified.registrationInfo;
  const f = fixture({ webauthn: { generateAuthenticationOptions, verifyAuthenticationResponse }, keyOverride: {
    credentialId: info.credential.id, publicKey: info.credential.publicKey, signCount: BigInt(info.credential.counter),
    deviceType: info.credentialDeviceType, backedUp: info.credentialBackedUp,
  } });
  const userHandle = sha(JSON.stringify([session.companyId, session.id, session.employeeId]));
  function assertion(issued, count, uv = true) {
    const client = clientData("webauthn.get", issued.options.challenge);
    const data = authHeader(uv ? 0x05 : 0x01, count);
    return { id: info.credential.id, rawId: info.credential.id, type: "public-key", clientExtensionResults: {}, response: {
      clientDataJSON: b64(client), authenticatorData: b64(data),
      signature: b64(sign("sha256", Buffer.concat([data, sha(client)]), reg.privateKey)), userHandle: b64(userHandle),
    } };
  }
  const entry = await f.options();
  await assert.rejects(() => f.verify(entry, { response: assertion(entry, 1, false) }), e => e.statusCode === 400);
  assert.equal(f.rows.length, 0);
  const punch = await f.verify(entry, { response: assertion(entry, 1) });
  assert.equal(punch.lateMinutes, 31);
  assert.equal(f.keys[0].signCount, 1n);
  await assert.rejects(() => f.verify(entry, { response: assertion(entry, 1) }), e => e.statusCode === 409);
  f.setTime(`${workDate}T12:00:00Z`);
  const exit = await f.options({ purpose: "CHECK_OUT" });
  const result = await f.verify(exit, { response: assertion(exit, 2) });
  assert.equal(result.workMinutes, 449);
  assert.equal(f.keys[0].signCount, 2n);
  assert.equal(f.rows.length, 1);
  assert.ok(f.rows[0].shiftSnapshot.checkOutVerification);
});
