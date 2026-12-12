"use strict";

const { createHash } = require("node:crypto");
const { getAttendancePasskeyConfig, createAttendanceChallenge, digestAttendanceChallenge } = require("./attendance-passkey-foundation.service");
const { makeSnapshot, ensureNewWorkDate, calculatedFields, createCalculated, updateCalculated, attendanceTransaction } = require("./attendance-persistence.service");
const { resolveSelfWorkDate } = require("./attendance-self-date.service");
const { attendanceCalendar } = require("./attendance-calendar.service");
const PURPOSES = ["CHECK_IN", "CHECK_OUT"];
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const scope = owner => ({ companyId: owner.companyId, userId: owner.userId, employeeId: owner.employeeId });
const employeeScope = owner => ({ companyId: owner.companyId, employeeId: owner.employeeId });
function ownerFor(session) {
  if (!session?.id) fail(401, "Authentication required.");
  if (![session.id, session.companyId, session.employeeId].every(v => typeof v === "string" && v.trim()) ||
      session.roleType === "SUPER_ADMIN" || !Number.isInteger(session.authVersion) || session.authVersion < 0 || session.authVersion > 2147483647)
    fail(403, "An active linked employee account is required.");
  return { companyId: session.companyId, userId: session.id, employeeId: session.employeeId, authVersion: session.authVersion };
}
function configFor(env, origin) {
  let config;
  try { config = getAttendancePasskeyConfig(env); } catch { fail(503, "Attendance passkeys are not configured."); }
  if (!config.enabled) fail(404, "Attendance passkeys are disabled.");
  if (origin !== config.origin) fail(403, "Forbidden attendance passkey origin.");
  return config;
}
async function requireOwner(db, owner, lock = false) {
  if (lock) {
    // Serialize all passkey activity for the account and punches for the employee.
    const users = await db.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${owner.userId} AND "companyId" = ${owner.companyId} FOR UPDATE`;
    const companies = await db.$queryRaw`SELECT "id" FROM "Company" WHERE "id" = ${owner.companyId} FOR SHARE`;
    const employees = await db.$queryRaw`SELECT "id" FROM "Employee" WHERE "id" = ${owner.employeeId} AND "companyId" = ${owner.companyId} FOR UPDATE`;
    if (users.length !== 1 || companies.length !== 1 || employees.length !== 1) fail(403, "Employee account unavailable.");
  }
  const user = await db.user.findFirst({ where: { id: owner.userId, companyId: owner.companyId, employeeId: owner.employeeId,
    authVersion: owner.authVersion, status: "ACTIVE" }, select: { roleType: true, company: { select: { status: true } },
    employee: { select: { companyId: true, status: true } } } });
  if (!user || user.roleType === "SUPER_ADMIN" || user.company?.status !== true || user.employee?.companyId !== owner.companyId || user.employee.status !== "ACTIVE")
    fail(403, "Employee account unavailable.");
}
function dateFor(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000")) fail(400, "Work date must be YYYY-MM-DD.");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) fail(400, "Invalid work date.");
  return date;
}
function base64url(value, max) {
  return typeof value === "string" && value.length > 0 && value.length <= max && /^[A-Za-z0-9_-]+$/.test(value) &&
    Buffer.from(value, "base64url").toString("base64url") === value;
}
function assertionResponse(raw, owner) {
  const r = raw?.response;
  if (!raw || raw.type !== "public-key" || !base64url(raw.id, 2048) || raw.rawId !== raw.id ||
      !base64url(r?.clientDataJSON, 8192) || !base64url(r?.authenticatorData, 16384) || !base64url(r?.signature, 4096)) fail(400, "Invalid passkey assertion.");
  const handle = createHash("sha256").update(JSON.stringify([owner.companyId, owner.userId, owner.employeeId])).digest("base64url");
  if (r.userHandle != null && r.userHandle !== handle) fail(400, "Invalid passkey user handle.");
  let client;
  try { client = JSON.parse(Buffer.from(r.clientDataJSON, "base64url").toString("utf8")); } catch { fail(400, "Invalid passkey assertion."); }
  if (!client || client.type !== "webauthn.get" || client.crossOrigin === true || client.topOrigin !== undefined) fail(400, "Cross-origin or invalid passkey assertion.");
  return { id: raw.id, rawId: raw.id, type: "public-key", clientExtensionResults: {}, response: {
    clientDataJSON: r.clientDataJSON, authenticatorData: r.authenticatorData, signature: r.signature,
    ...(r.userHandle != null && { userHandle: r.userHandle }) } };
}
function liveChallenge(owner, config, id, now) {
  return { ...scope(owner), id, authVersion: owner.authVersion, purpose: { in: PURPOSES }, origin: config.origin,
    rpId: config.rpId, consumedAt: null, createdAt: { lte: now }, expiresAt: { gt: now } };
}
const activeCredentials = (owner, config) => ({ ...scope(owner), rpId: config.rpId, revokedAt: null });
async function ensureNoOverlappingOpen(db, owner, date, now) {
  // Valid shift windows cannot reach more than three calendar days from a work date.
  const day = 86400000;
  const rows = await db.attendance.findMany({ where: { ...employeeScope(owner), checkOut: null,
    calculationState: { not: null }, date: { gte: new Date(+date - 3 * day), lte: new Date(+date + 3 * day) } },
    select: { date: true, shiftSnapshot: true }, take: 8 });
  if (rows.length >= 8 || rows.some(row => +row.date !== +date && (!Number.isFinite(row.shiftSnapshot?.window?.checkOutClosesMs) || row.shiftSnapshot.window.checkOutClosesMs >= +now)))
    fail(409, "Another shift is still open. Complete that attendance first.");
}
async function checkoutTarget(db, owner, date) {
  const row = await db.attendance.findFirst({ where: { ...employeeScope(owner), date } });
  if (!row || !row.calculationState || !row.checkIn || row.checkOut || row.shiftSnapshot?.version !== 1 || !row.shiftSnapshot.window)
    fail(409, "No open calculated attendance for this work date.");
  return row;
}
async function preview(db, owner, purpose, date, now) {
  if (purpose === "CHECK_IN") {
    await ensureNewWorkDate(db, owner.companyId, owner.employeeId, date);
    await ensureNoOverlappingOpen(db, owner, date, now);
    const snapshot = await makeSnapshot(db, owner.companyId, owner.employeeId, date);
    calculatedFields(snapshot, now, null, now);
  } else {
    const existing = await checkoutTarget(db, owner, date);
    calculatedFields(existing.shiftSnapshot, existing.checkIn, now, now);
  }
}
function publicAttendance(row, purpose) {
  // No employee object, credential ID, key, signature counter or challenge digest.
  return { id: row.id, workDate: row.date.toISOString().slice(0, 10), purpose, status: row.status,
    calculationState: row.calculationState, checkIn: row.checkIn, checkOut: row.checkOut, workMinutes: row.workMinutes,
    lateMinutes: row.lateMinutes, earlyExitMinutes: row.earlyExitMinutes, overtimeCandidateMinutes: row.overtimeCandidateMinutes };
}
function createPunchService({ db, webauthn, env = process.env, clock = () => new Date(), comparePassword }) {
  async function options({ session, origin, purpose, workDate }) {
    const config = configFor(env, origin), owner = ownerFor(session);
    if (!PURPOSES.includes(purpose)) fail(400, "Invalid attendance purpose.");
    if (workDate !== undefined) dateFor(workDate);
    return attendanceTransaction(db, async tx => {
      await requireOwner(tx, owner, true);
      const now = clock();
      let selectedDate = workDate;
      if (selectedDate === undefined) {
        const selection = await resolveSelfWorkDate(tx, owner, now);
        if (selection.nextAction !== purpose) fail(409, "No matching attendance action is available. Refresh your attendance status.");
        selectedDate = selection.workDate;
      }
      const date = dateFor(selectedDate);
      await preview(tx, owner, purpose, date, now);
      const credentials = await tx.attendancePasskey.findMany({ where: activeCredentials(owner, config),
        select: { credentialId: true, transports: true }, take: 6 });
      if (!credentials.length) fail(409, "Register an attendance passkey first.");
      if (credentials.length > 5) fail(409, "Passkey limit exceeded. Contact your administrator.");
      const challenges = { ...scope(owner), purpose: { in: PURPOSES } };
      await tx.attendancePasskeyChallenge.deleteMany({ where: { ...challenges, expiresAt: { lte: now } } });
      if (await tx.attendancePasskeyChallenge.count({ where: { ...challenges, expiresAt: { gt: now } } }) >= 5)
        fail(429, "Too many attendance challenges. Try again after expiry.");
      const issued = createAttendanceChallenge({ ...owner, config, purpose, workDate: selectedDate }, now);
      const publicKey = await webauthn.generateAuthenticationOptions({ rpID: config.rpId, challenge: Buffer.from(issued.challenge, "base64url"),
        allowCredentials: credentials.map(c => ({ id: c.credentialId, transports: c.transports })), userVerification: "required", timeout: 60000 });
      if (publicKey.challenge !== issued.challenge) fail(500, "Attendance challenge generation failed.");
      const saved = await tx.attendancePasskeyChallenge.create({ data: issued.record, select: { id: true, expiresAt: true } });
      return { challengeId: saved.id, expiresAt: saved.expiresAt, purpose, workDate: selectedDate, options: publicKey };
    });
  }
  async function verify({ session, origin, challengeId, response: raw }) {
    const config = configFor(env, origin), owner = ownerFor(session);
    if (typeof challengeId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(challengeId)) fail(400, "Invalid challenge ID.");
    const response = assertionResponse(raw, owner);
    await requireOwner(db, owner);
    const record = await db.attendancePasskeyChallenge.findFirst({ where: liveChallenge(owner, config, challengeId, clock()) });
    if (!record || !record.workDate) fail(409, "Attendance challenge unavailable or expired.");
    const keyScope = { ...activeCredentials(owner, config), credentialId: response.id };
    const key = await db.attendancePasskey.findFirst({ where: keyScope });
    if (!key) fail(403, "Attendance passkey unavailable.");
    let verification;
    try {
      verification = await webauthn.verifyAuthenticationResponse({ response,
        expectedChallenge: candidate => { try { return digestAttendanceChallenge(candidate) === record.challengeDigest; } catch { return false; } },
        expectedOrigin: config.origin, expectedRPID: config.rpId, requireUserVerification: true,
        credential: { id: key.credentialId, publicKey: new Uint8Array(key.publicKey), counter: Number(key.signCount), transports: key.transports } });
    } catch { fail(400, "Attendance passkey verification failed."); }
    const info = verification?.authenticationInfo;
    if (!verification?.verified || !info || !Number.isSafeInteger(info.newCounter) || info.newCounter < 0 || info.newCounter > 4294967295 ||
        ((key.signCount !== 0n || info.newCounter !== 0) && BigInt(info.newCounter) <= key.signCount) ||
        info.credentialDeviceType !== key.deviceType || typeof info.credentialBackedUp !== "boolean" ||
        (info.credentialBackedUp && key.deviceType !== "multiDevice")) fail(400, "Invalid verified passkey metadata.");
    return attendanceTransaction(db, async tx => {
      await requireOwner(tx, owner, true);
      const now = clock();
      const date = dateFor(record.workDate.toISOString().slice(0, 10));
      const claim = await tx.attendancePasskeyChallenge.updateMany({ where: { ...liveChallenge(owner, config, challengeId, now),
        purpose: record.purpose, workDate: date, challengeDigest: record.challengeDigest }, data: { consumedAt: now } });
      if (claim.count !== 1) fail(409, "Attendance challenge unavailable or expired.");
      const updated = await tx.attendancePasskey.updateMany({ where: { ...keyScope, id: key.id, signCount: key.signCount,
        publicKey: key.publicKey, deviceType: key.deviceType, backedUp: key.backedUp },
        data: { signCount: BigInt(info.newCounter), backedUp: info.credentialBackedUp, lastUsedAt: now } });
      if (updated.count !== 1) fail(409, "Attendance passkey changed. Start again.");
      // Only trusted server values cross into the attendance persistence layer.
      const proof = { method: "WEBAUTHN", userId: owner.userId, passkeyId: key.id, verifiedAt: now.toISOString() };
      let row;
      if (record.purpose === "CHECK_IN") {
        await ensureNoOverlappingOpen(tx, owner, date, now);
        row = await createCalculated(tx, owner.companyId, { employeeId: owner.employeeId, date: date.toISOString().slice(0, 10), checkIn: now }, now, proof);
      } else {
        const existing = await checkoutTarget(tx, owner, date);
        row = await updateCalculated(tx, owner.companyId, existing, { calculationMode: "SHIFT", checkOut: now }, now, proof);
      }
      return publicAttendance(row, record.purpose);
    });
  }
  async function status({ session, origin }) {
    const config = configFor(env, origin), owner = ownerFor(session);
    return attendanceTransaction(db, async tx => {
      await requireOwner(tx, owner);
      const now = clock();
      const selection = await resolveSelfWorkDate(tx, owner, now);
      const calendar = await attendanceCalendar(tx, owner, selection.workDate);
      const keys = await tx.attendancePasskey.findMany({ where: { ...scope(owner), revokedAt: null },
        select: { id: true, rpId: true, deviceType: true, backedUp: true, createdAt: true, lastUsedAt: true },
        orderBy: { createdAt: "desc" }, take: 6 });
      const history = await tx.attendance.findMany({ where: employeeScope(owner),
        select: { id: true, date: true, status: true, calculationState: true, checkIn: true, checkOut: true,
          workMinutes: true, lateMinutes: true, earlyExitMinutes: true, overtimeCandidateMinutes: true },
        orderBy: [{ date: "desc" }, { id: "desc" }], take: 30 });
      const passkeys = keys.map(k => ({ id: k.id, deviceType: k.deviceType, backedUp: k.backedUp,
        createdAt: k.createdAt, lastUsedAt: k.lastUsedAt, usableHere: k.rpId === config.rpId }));
      const canRegister = passkeys.length < 5;
      const canPunch = !!selection.nextAction && passkeys.length <= 5 && passkeys.some(k => k.usableHere);
      return { serverTime: now, ...selection, calendar, canRegister, canPunch, passkeys,
        history: history.map(row => ({ id: row.id, recordedDate: row.date, status: row.status,
          calculationState: row.calculationState, workDate: row.calculationState ? row.date.toISOString().slice(0, 10) : null,
          checkIn: row.checkIn, checkOut: row.checkOut, workMinutes: row.workMinutes, lateMinutes: row.lateMinutes,
          earlyExitMinutes: row.earlyExitMinutes, overtimeCandidateMinutes: row.overtimeCandidateMinutes })) };
    });
  }
  async function revoke({ session, origin, passkeyId, password }) {
    configFor(env, origin);
    const owner = ownerFor(session);
    if (typeof passkeyId !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(passkeyId)) fail(400, "Invalid passkey ID.");
    if (typeof password !== "string" || !password || Buffer.byteLength(password) > 1024) fail(400, "Current password is required.");
    await requireOwner(db, owner);
    const where = { id: owner.userId, companyId: owner.companyId, employeeId: owner.employeeId, authVersion: owner.authVersion, status: "ACTIVE" };
    const account = await db.user.findFirst({ where, select: { password: true } });
    if (!account || !(await comparePassword(password, account.password))) fail(403, "Current password is incorrect.");
    const confirmedHash = account.password;
    return attendanceTransaction(db, async tx => {
      await requireOwner(tx, owner, true);
      const current = await tx.user.findFirst({ where, select: { password: true } });
      if (!current || current.password !== confirmedHash) fail(403, "Account changed. Sign in again.");
      const now = clock();
      const updated = await tx.attendancePasskey.updateMany({ where: { ...scope(owner), id: passkeyId, revokedAt: null }, data: { revokedAt: now } });
      if (updated.count !== 1) fail(404, "Active passkey not found.");
      // All outstanding challenges for this identity are invalidated; consumed
      // challenges and historical attendance evidence are left untouched.
      await tx.attendancePasskeyChallenge.deleteMany({ where: { ...scope(owner), consumedAt: null } });
      return { id: passkeyId, revokedAt: now };
    });
  }
  return { options, verify, status, revoke };
}
function punchHandler(operation) {
  return async (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    try {
      configFor(process.env, req.get("origin"));
      const service = createPunchService({ db: require("../../config/prisma"), webauthn: ["options", "verify"].includes(operation) ? require("@simplewebauthn/server") : undefined,
        comparePassword: operation === "revoke" ? require("bcryptjs").compare : undefined });
      const result = await service[operation]({ session: req.user, origin: req.get("origin"), purpose: req.body?.purpose,
        workDate: req.body?.workDate, challengeId: req.body?.challengeId, response: req.body?.response, passkeyId: req.body?.passkeyId, password: req.body?.password });
      if (operation === "status") {
        const { hasPermission } = require("../../middleware/permission.middleware");
        result.canRegister = result.canRegister && hasPermission(req.user, "attendanceSelf.register");
        result.canPunch = result.canPunch && hasPermission(req.user, "attendanceSelf.punch");
      }
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      const statusCode = [400, 401, 403, 404, 409, 429, 503].includes(error.statusCode) ? error.statusCode : 500;
      return next(Object.assign(new Error(statusCode === 500 ? "Attendance passkey punch failed." : error.message), { statusCode }));
    }
  };
}
module.exports = { createPunchService, punchOptions: punchHandler("options"), punchVerify: punchHandler("verify"), selfStatus: punchHandler("status"), selfRevoke: punchHandler("revoke") };
