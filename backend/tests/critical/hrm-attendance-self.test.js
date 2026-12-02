"use strict";
const test = require("node:test"), assert = require("node:assert/strict");
const { fixture, session, origin, workDate, rpID } = require("../helpers/attendancePunchFixture");
const { createPunchService } = require("../../src/modules/hrm/attendance-passkey-punch.service");
const env = { NODE_ENV: "test", FRONTEND_URL: origin, ATTENDANCE_PASSKEY_ENABLED: "true", ATTENDANCE_PASSKEY_ORIGIN: origin, ATTENDANCE_PASSKEY_RP_ID: rpID };
const denied = (fn, status) => assert.rejects(fn, e => e.statusCode === status);
function self(f, overrides = {}) {
  const service = createPunchService({ db: f.db, env, clock: () => f.now, comparePassword: async (p, h) => p === "qa-password" && h === "qa-hash", ...overrides });
  return { status: (changes = {}) => service.status({ session, origin, ...changes }), revoke: (changes = {}) => service.revoke({ session, origin, passkeyId: "passkey-a", password: "qa-password", ...changes }) };
}
test("self status is scoped, read-only and returns only safe passkey and attendance fields", async () => {
  const f = fixture(), s = self(f);
  f.rows.push({ id: "foreign", companyId: "foreign", employeeId: session.employeeId, date: new Date(`${workDate}T00:00:00Z`) });
  f.rows.push({ id: "other", companyId: session.companyId, employeeId: "other", date: new Date(`${workDate}T00:00:00Z`) });
  f.rows.push({ id: "legacy", companyId: session.companyId, employeeId: session.employeeId, date: new Date("2026-11-30T18:00:00Z"), status: "PRESENT", calculationState: null, workMinutes: 480, shiftSnapshot: { secret: true }, employee: { password: "secret" } });
  const before = structuredClone(f.rows), r = await s.status({ employeeId: "other", companyId: "foreign" });
  assert.equal(r.nextAction, "CHECK_IN"); assert.equal(r.workDate, workDate); assert.equal(r.canPunch, true); assert.equal(r.canRegister, true);
  assert.equal(+r.serverTime, +f.now); assert.equal(r.history.length, 1); assert.equal(r.history[0].id, "legacy"); assert.equal(r.history[0].workDate, null); assert.equal(r.history[0].shiftSnapshot, undefined);
  assert.equal(r.passkeys[0].id, "passkey-a"); for (const key of ["publicKey", "credentialId", "signCount", "transports", "userId", "companyId"]) assert.equal(r.passkeys[0][key], undefined);
  assert.doesNotThrow(() => JSON.stringify(r)); assert.deepEqual(f.rows, before); assert.equal(f.challenges.length, 0);
});
test("self status requires enabled feature, trusted origin and current linked employee", async () => {
  const f = fixture(); await denied(() => self(f, { env: {} }).status(), 404);
  await denied(() => self(f).status({ origin: "https://wrong.test" }), 403);
  await denied(() => self(f).status({ session: { ...session, authVersion: 1 } }), 403);
  await denied(() => self(f).status({ session: { ...session, employeeId: null } }), 403);
  f.account.employee.status = "INACTIVE"; await denied(() => self(f).status(), 403);
});
test("automatic work date is selected and bound to the challenge without changing explicit dates", async () => {
  const f = fixture(), o = await f.options({ workDate: undefined });
  assert.equal(o.workDate, workDate); assert.equal(f.challenges[0].workDate.toISOString().slice(0, 10), workDate);
  await denied(() => f.options({ workDate: null }), 400); await denied(() => f.options({ workDate: undefined, purpose: "CHECK_OUT" }), 409);
  assert.equal(f.challenges.length, 1); assert.equal((await f.verify(o)).workDate, workDate);
});
test("automatic date uses next local day for early check-in crossing midnight", async () => {
  const f = fixture({ shiftOverride: { startTime: "00:30", endTime: "09:00", earlyCheckInMinutes: 120 } });
  f.setTime("2026-12-01T17:00:00Z");
  assert.equal((await self(f).status()).workDate, workDate);
  assert.equal((await f.options({ workDate: undefined })).workDate, workDate);
});
test("automatic date uses previous local day for permitted late night check-in", async () => {
  const f = fixture({ shiftOverride: { startTime: "23:30", endTime: "08:00" } });
  f.setTime("2026-12-02T18:30:00Z");
  assert.equal((await self(f).status()).workDate, workDate);
  assert.equal((await f.options({ workDate: undefined })).workDate, workDate);
});
test("automatic checkout prioritizes historical shift after timezone and assignment change", async () => {
  const f = fixture({ shiftOverride: { startTime: "22:00", endTime: "06:00" } });
  f.setTime(`${workDate}T16:00:00Z`); await f.verify(await f.options({ workDate: undefined }));
  f.employee.shift = null; f.setTimezone("UTC"); f.setTime("2026-12-03T00:00:00Z");
  const r = await self(f).status(); assert.equal(r.nextAction, "CHECK_OUT"); assert.equal(r.workDate, workDate); assert.equal(r.shift.timeZone, "Asia/Dhaka");
  const o = await f.options({ purpose: "CHECK_OUT", workDate: undefined }); assert.equal(o.workDate, workDate); assert.equal((await f.verify(o)).workMinutes, 420);
});
test("status is non-mutating outside entry window and when shift is unavailable", async () => {
  const f = fixture(); f.setTime(`${workDate}T06:00:00Z`);
  let r = await self(f).status(); assert.equal(r.nextAction, null); assert.equal(r.reason, "OUTSIDE_CHECK_IN_WINDOW"); assert.equal(r.canPunch, false);
  await denied(() => f.options({ workDate: undefined }), 409); f.employee.shift = null; r = await self(f).status(); assert.equal(r.reason, "SHIFT_UNAVAILABLE"); assert.equal(r.canRegister, true); assert.equal(f.rows.length, 0);
});
test("existing manual attendance blocks automatic check-in and absence is not persisted", async () => {
  const f = fixture(); f.rows.push({ id: "manual", companyId: session.companyId, employeeId: session.employeeId, date: new Date(`${workDate}T00:00:00Z`), calculationState: null, checkOut: null });
  const r = await self(f).status(); assert.equal(r.reason, "ATTENDANCE_EXISTS"); assert.equal(r.nextAction, null);
  await denied(() => f.options({ workDate: undefined }), 409); assert.equal(f.rows.length, 1); assert.equal(f.challenges.length, 0);
});
test("ambiguous open historical records require review rather than selecting a punch", async () => {
  const f = fixture(); for (const date of ["2026-12-01", workDate]) f.rows.push({ id: date, companyId: session.companyId, employeeId: session.employeeId, date: new Date(`${date}T00:00:00Z`), calculationState: "CHECKED_IN", checkOut: null, shiftSnapshot: { window: { checkOutClosesMs: +f.now + 60000 } } });
  assert.equal((await self(f).status()).reason, "AMBIGUOUS_SHIFT"); await denied(() => f.options({ workDate: undefined }), 409); assert.equal(f.challenges.length, 0);
});
test("status does not offer checkout at same instant and does not block next shift with expired checkout", async () => {
  const f = fixture(); await f.verify(await f.options()); assert.equal((await self(f).status()).reason, "WAIT_FOR_CHECKOUT");
  f.setTime("2026-12-03T03:31:00Z"); const r = await self(f).status(); assert.equal(r.nextAction, "CHECK_IN"); assert.equal(r.workDate, "2026-12-03"); assert.equal(f.rows.length, 1);
});
test("status reports unavailable credential and revocation is owner scoped and password protected", async () => {
  const f = fixture(), s = self(f); f.account.password = "qa-hash";
  await denied(() => s.revoke({ password: "wrong" }), 403); await denied(() => s.revoke({ passkeyId: "foreign" }), 404); assert.equal(f.keys[0].revokedAt, null);
  const r = await s.revoke(); assert.equal(r.id, "passkey-a"); assert.equal(+r.revokedAt, +f.now); assert.equal((await s.status()).canPunch, false); assert.equal((await s.status()).passkeys.length, 0);
  await denied(() => s.revoke(), 404);
});
test("revocation invalidates outstanding challenges but preserves consumed challenge and attendance", async () => {
  const f = fixture(), s = self(f); f.account.password = "qa-hash";
  const entry = await f.options(); await f.verify(entry); f.setTime(`${workDate}T03:32:00Z`);
  const exit = await f.options({ purpose: "CHECK_OUT" }); const before = structuredClone(f.rows); await s.revoke();
  assert.equal(f.challenges.length, 1); assert.equal(f.challenges[0].id, entry.challengeId); assert.ok(f.challenges[0].consumedAt);
  await denied(() => f.verify(exit), 409); assert.deepEqual(f.rows, before); assert.equal(f.keys[0].signCount, 1n);
});
test("revocation rolls back if challenge invalidation fails", async () => {
  const f = fixture(); f.account.password = "qa-hash"; const s = self(f); await f.options();
  f.db.attendancePasskeyChallenge.deleteMany = async () => { throw new Error("QA simulated failure"); };
  await assert.rejects(() => s.revoke(), /QA simulated failure/); assert.equal(f.keys[0].revokedAt, null); assert.equal(f.challenges.length, 1);
});
test("concurrent revoke requests succeed only once", async () => {
  const f = fixture(); f.account.password = "qa-hash"; const s = self(f);
  const r = await Promise.allSettled([s.revoke(), s.revoke()]); assert.equal(r.filter(x => x.status === "fulfilled").length, 1); assert.equal(r.find(x => x.status === "rejected").reason.statusCode, 404);
});
test("status read avoids mutation audit writes while revocation remains audited and redacted", async () => {
  const auditPath = require.resolve("../../src/utils/auditLog");
  const middlewarePath = require.resolve("../../src/middleware/auditLog.middleware");
  const previousAudit = require.cache[auditPath], previousMiddleware = require.cache[middlewarePath];
  const logs = [];
  try {
    require.cache[auditPath] = { id: auditPath, filename: auditPath, loaded: true, exports: {
      createAuditLog: data => logs.push(data), inferModuleFromPath: () => "HRM", inferActionFromMethod: () => "CREATE", sanitizeValue: x => x
    } };
    delete require.cache[middlewarePath];
    const { auditLogMiddleware } = require(middlewarePath);
    const { EventEmitter } = require("node:events");
    function send(path) {
      const res = new EventEmitter(); res.statusCode = 200;
      let next = false;
      auditLogMiddleware({ method: "POST", originalUrl: path, body: { password: "qa-password" }, query: { private: "secret" }, user: session }, res, () => { next = true; });
      assert.ok(next); res.emit("finish");
    }
    send("/api/hrm/attendance/passkeys/self/status?x=y"); assert.equal(logs.length, 0);
    send("/api/hrm/attendance/passkeys/self/revoke?x=y"); assert.equal(logs.length, 1);
    assert.deepEqual(logs[0].metadata.body, { redacted: true }); assert.deepEqual(logs[0].metadata.query, {});
    assert.ok(!JSON.stringify(logs[0]).includes("qa-password"));
  } finally {
    if (previousAudit) require.cache[auditPath] = previousAudit; else delete require.cache[auditPath];
    if (previousMiddleware) require.cache[middlewarePath] = previousMiddleware; else delete require.cache[middlewarePath];
  }
});
