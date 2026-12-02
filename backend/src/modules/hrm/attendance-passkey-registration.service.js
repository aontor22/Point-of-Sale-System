"use strict";

const { createHash } = require("node:crypto");
const { getAttendancePasskeyConfig, createAttendanceChallenge, digestAttendanceChallenge } = require("./attendance-passkey-foundation.service");

const MAX_CREDENTIALS = 5;
const MAX_LIVE_CHALLENGES = 5;
const TRANSPORTS = new Set(["internal", "usb", "nfc", "ble", "hybrid", "smart-card", "cable"]);
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const transaction = async (db, fn) => {
  try { return await db.$transaction(fn, { isolationLevel: "Serializable" }); }
  catch (error) {
    if (["P2002", "P2034"].includes(error.code)) fail(409, "Registration conflict. Start a new registration.");
    throw error;
  }
};
function configFor(env, origin) {
  let config;
  try { config = getAttendancePasskeyConfig(env); }
  catch { fail(503, "Attendance passkeys are not configured."); }
  if (!config.enabled) fail(404, "Attendance passkeys are disabled.");
  if (origin !== config.origin) fail(403, "Forbidden attendance passkey origin.");
  return config;
}
function sessionOwner(session) {
  if (!session?.id) fail(401, "Authentication required.");
  if (!session.companyId || !session.employeeId || session.roleType === "SUPER_ADMIN" ||
      !Number.isSafeInteger(session.authVersion)) fail(403, "An active linked employee account is required.");
  return { companyId: session.companyId, userId: session.id, employeeId: session.employeeId, authVersion: session.authVersion };
}
function ownerWhere(owner) {
  return { companyId: owner.companyId, userId: owner.userId, employeeId: owner.employeeId };
}
async function currentOwner(db, owner, lock = false) {
  if (lock) {
    const rows = await db.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${owner.userId} AND "companyId" = ${owner.companyId} FOR UPDATE`;
    if (rows.length !== 1) fail(403, "Employee account unavailable.");
  }
  const user = await db.user.findFirst({ where: { id: owner.userId, companyId: owner.companyId,
    employeeId: owner.employeeId, authVersion: owner.authVersion, status: "ACTIVE" },
    select: { id: true, email: true, fullName: true, password: true, roleType: true,
      company: { select: { status: true } }, employee: { select: { companyId: true, status: true } } } });
  if (!user || user.roleType === "SUPER_ADMIN" || user.company?.status !== true ||
      user.employee?.companyId !== owner.companyId || user.employee.status !== "ACTIVE") {
    fail(403, "Employee account unavailable.");
  }
  return user;
}
function base64url(value, max) {
  return typeof value === "string" && value.length > 0 && value.length <= max && /^[A-Za-z0-9_-]+$/.test(value) &&
    Buffer.from(value, "base64url").toString("base64url") === value;
}
function registrationResponse(response) {
  if (!response || typeof response !== "object" || response.type !== "public-key" ||
      !base64url(response.id, 2048) || response.rawId !== response.id ||
      !base64url(response.response?.clientDataJSON, 8192) ||
      !base64url(response.response?.attestationObject, 131072)) fail(400, "Invalid registration response.");
  let client;
  try { client = JSON.parse(Buffer.from(response.response.clientDataJSON, "base64url").toString("utf8")); }
  catch { fail(400, "Invalid registration response."); }
  if (!client || client.type !== "webauthn.create" || client.crossOrigin === true || client.topOrigin !== undefined) fail(400, "Cross-origin or invalid registration response.");
  // Ignore all extension output and optional client fields not used by verification.
  const transports = Array.isArray(response.response.transports) ? [...new Set(response.response.transports.filter(t => TRANSPORTS.has(t)))] : [];
  return { id: response.id, rawId: response.rawId, type: "public-key", clientExtensionResults: {}, response: {
    clientDataJSON: response.response.clientDataJSON, attestationObject: response.response.attestationObject, transports } };
}
function challengeWhere(owner, config, id, now) {
  return { ...ownerWhere(owner), id, authVersion: owner.authVersion, purpose: "REGISTER", workDate: null,
    origin: config.origin, rpId: config.rpId, consumedAt: null, createdAt: { lte: now }, expiresAt: { gt: now } };
}
function matchDigest(record) {
  return candidate => { try { return digestAttendanceChallenge(candidate) === record.challengeDigest; } catch { return false; } };
}
function credentialData(info, response, owner, config, now) {
  const c = info?.credential;
  if (!c || c.id !== response.id || !base64url(c.id, 2048) || !(c.publicKey instanceof Uint8Array) ||
      c.publicKey.byteLength < 1 || c.publicKey.byteLength > 16384 || !Number.isSafeInteger(c.counter) ||
      c.counter < 0 || c.counter > 4294967295 || !["singleDevice", "multiDevice"].includes(info.credentialDeviceType) ||
      typeof info.credentialBackedUp !== "boolean" || (info.credentialBackedUp && info.credentialDeviceType !== "multiDevice")) fail(400, "Invalid verified credential metadata.");
  return { ...ownerWhere(owner), credentialId: c.id, publicKey: Buffer.from(c.publicKey), signCount: BigInt(c.counter),
    rpId: config.rpId, deviceType: info.credentialDeviceType, backedUp: info.credentialBackedUp,
    transports: response.response.transports, createdAt: now };
}
function createRegistrationService({ db, webauthn, comparePassword, env = process.env, clock = () => new Date() }) {
  async function options({ session, origin, password }) {
    const config = configFor(env, origin), owner = sessionOwner(session);
    if (typeof password !== "string" || !password || Buffer.byteLength(password) > 1024) fail(400, "Current password is required.");
    const account = await currentOwner(db, owner);
    if (!(await comparePassword(password, account.password))) fail(403, "Current password is incorrect.");
    return transaction(db, async tx => {
      const current = await currentOwner(tx, owner, true);
      if (current.password !== account.password) fail(403, "Account changed. Sign in again.");
      const now = clock();
      const scope = { ...ownerWhere(owner), revokedAt: null };
      const credentials = await tx.attendancePasskey.findMany({ where: scope, select: { credentialId: true }, take: MAX_CREDENTIALS });
      if (credentials.length >= MAX_CREDENTIALS) fail(409, "Active passkey limit reached.");
      const challengeScope = { ...ownerWhere(owner), purpose: "REGISTER" };
      await tx.attendancePasskeyChallenge.deleteMany({ where: { ...challengeScope, expiresAt: { lte: now } } });
      const live = await tx.attendancePasskeyChallenge.count({ where: { ...challengeScope, expiresAt: { gt: now } } });
      if (live >= MAX_LIVE_CHALLENGES) fail(429, "Too many registration challenges. Try again after expiry.");
      const issued = createAttendanceChallenge({ ...owner, config, purpose: "REGISTER" }, now);
      const publicKey = await webauthn.generateRegistrationOptions({ rpName: "Zensoft POS", rpID: config.rpId,
        userName: current.email, userDisplayName: current.fullName, userID: createHash("sha256").update(JSON.stringify([owner.companyId, owner.userId, owner.employeeId])).digest(),
        challenge: Buffer.from(issued.challenge, "base64url"), timeout: 60000, attestationType: "none",
        authenticatorSelection: { authenticatorAttachment: "platform", userVerification: "required", residentKey: "preferred" },
        supportedAlgorithmIDs: [-7], excludeCredentials: credentials.map(c => ({ id: c.credentialId })) });
      if (publicKey.challenge !== issued.challenge) fail(500, "Registration challenge generation failed.");
      const saved = await tx.attendancePasskeyChallenge.create({ data: issued.record, select: { id: true, expiresAt: true } });
      return { challengeId: saved.id, expiresAt: saved.expiresAt, options: publicKey };
    });
  }
  async function verify({ session, origin, challengeId, response: raw }) {
    const config = configFor(env, origin), owner = sessionOwner(session);
    if (typeof challengeId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(challengeId)) fail(400, "Invalid challenge ID.");
    const response = registrationResponse(raw);
    await currentOwner(db, owner);
    const record = await db.attendancePasskeyChallenge.findFirst({ where: challengeWhere(owner, config, challengeId, clock()) });
    if (!record) fail(409, "Registration challenge unavailable or expired.");
    let verification;
    try { verification = await webauthn.verifyRegistrationResponse({ response, expectedChallenge: matchDigest(record),
      expectedOrigin: config.origin, expectedRPID: config.rpId, requireUserVerification: true }); }
    catch { fail(400, "Passkey registration verification failed."); }
    if (!verification.verified) fail(400, "Passkey registration verification failed.");
    return transaction(db, async tx => {
      await currentOwner(tx, owner, true);
      const now = clock();
      const data = credentialData(verification.registrationInfo, response, owner, config, now);
      const count = await tx.attendancePasskey.count({ where: { ...ownerWhere(owner), revokedAt: null } });
      if (count >= MAX_CREDENTIALS) fail(409, "Active passkey limit reached.");
      const claim = await tx.attendancePasskeyChallenge.updateMany({ where: { ...challengeWhere(owner, config, challengeId, now),
        challengeDigest: record.challengeDigest }, data: { consumedAt: now } });
      if (claim.count !== 1) fail(409, "Registration challenge unavailable or expired.");
      // Single transaction: a failed credential insert also rolls back the claim.
      return tx.attendancePasskey.create({ data, select: { id: true, deviceType: true, backedUp: true, createdAt: true } });
    });
  }
  return { options, verify };
}

function registrationHandler(operation) {
  return async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      // Validate the feature and trusted origin before loading the crypto library.
      configFor(process.env, req.get("origin"));
      const service = createRegistrationService({ db: require("../../config/prisma"), webauthn: require("@simplewebauthn/server"),
        comparePassword: require("bcryptjs").compare });
      const result = await service[operation]({ session: req.user, origin: req.get("origin"),
        password: req.body?.password, challengeId: req.body?.challengeId, response: req.body?.response });
      return res.status(operation === "verify" ? 201 : 200).json({ success: true, data: result });
    } catch (error) {
      // Never pass raw verifier/ORM messages or credential material to request logs.
      const statusCode = [400, 401, 403, 404, 409, 429, 503].includes(error.statusCode) ? error.statusCode : 500;
      return next(Object.assign(new Error(statusCode === 500 ? "Attendance passkey registration failed." : error.message), { statusCode }));
    }
  };
}
module.exports = { createRegistrationService, registrationOptions: registrationHandler("options"), registrationVerify: registrationHandler("verify") };
