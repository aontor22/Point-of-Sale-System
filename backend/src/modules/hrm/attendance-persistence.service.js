"use strict";

const { calculateAttendance, DEFAULT_TIME_ZONE } = require("./attendance-calculation.service");
const { mergeSettings } = require("../../utils/settingsPolicy");

const HOUR = 3600000;
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const conflict = message => fail(409, message);

function workDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(400, "Date must be YYYY-MM-DD");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(+date) || date.toISOString().slice(0, 10) !== value) fail(400, "Invalid work date");
  return date;
}

function validateMode(body) {
  if (body.calculationMode !== undefined && !["MANUAL", "SHIFT"].includes(body.calculationMode)) fail(400, "Invalid attendance calculation mode");
}

async function attendanceTransaction(prisma, operation) {
  try {
    return await prisma.$transaction(operation, { isolationLevel: "Serializable" });
  } catch (error) {
    const states = new Set(["40001", "40P01", "23505"]);
    const adapter = error?.code === "P2010" ? error.meta?.driverAdapterError : error;
    const driverConflict = adapter?.name === "DriverAdapterError" && (
      states.has(adapter.cause?.originalCode) || states.has(adapter.cause?.code) ||
      adapter.cause?.kind === "TransactionWriteConflict" || adapter.message === "TransactionWriteConflict"
    );
    if (["P2034", "P2002"].includes(error?.code) || states.has(error?.code) ||
      (error?.code === "P2010" && states.has(error.meta?.code)) || driverConflict) {
      conflict("Attendance changed concurrently or already exists; refresh and retry");
    }
    throw error;
  }
}

async function requireEmployee(db, companyId, employeeId, withShift = false) {
  if (typeof employeeId !== "string" || !employeeId.trim()) fail(400, "Employee is required");
  const employee = await db.employee.findFirst({ where: { id: employeeId, companyId }, ...(withShift && { include: { shift: true } }) });
  if (!employee) fail(404, "Employee not found");
  return employee;
}

// The old endpoint used host-local midnight. Noncanonical legacy dates near a
// calendar day cannot reliably be attributed to a work date without provenance.
// Refuse a new calculated record in that case instead of duplicating history.
async function ensureNewWorkDate(db, companyId, employeeId, date) {
  const old = await db.attendance.findFirst({ where: { companyId, employeeId,
    date: { gte: new Date(+date - 14 * HOUR), lte: new Date(+date + 14 * HOUR) } }, select: { id: true } });
  if (old) conflict("Attendance already exists or a legacy date overlaps; review the existing record");
}

// Protect calculated rows from legacy manual writes, even if a non-UTC host
// would normalize the requested date to a neighboring UTC timestamp.
async function guardManualTarget(db, companyId, employeeId, date, bodyDate) {
  if (!Number.isFinite(+date)) fail(400, "Invalid attendance date");
  const exactDate = typeof bodyDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(bodyDate) ? workDate(bodyDate) : null;
  const dates = exactDate ? { in: [date, exactDate] } : { gte: new Date(+date - 14 * HOUR), lte: new Date(+date + 14 * HOUR) };
  const existing = await db.attendance.findFirst({ where: { companyId, employeeId,
    calculationState: { not: null }, date: dates }, select: { id: true } });
  if (existing) conflict("Calculated attendance cannot be overwritten by a manual request");
}

const shiftKeys = ["startTime", "endTime", "breakMinutes", "lateGraceMinutes", "earlyCheckInMinutes", "maxLateCheckInMinutes", "earlyExitGraceMinutes", "maxLateCheckOutMinutes"];

async function makeSnapshot(db, companyId, employeeId, date) {
  const employee = await requireEmployee(db, companyId, employeeId, true);
  const shift = employee.shift;
  if (employee.status !== "ACTIVE" || !shift || shift.companyId !== companyId || !shift.status) fail(400, "An active employee with an active shift is required");
  const settings = await db.appSetting.findMany({ where: { companyId, section: "general", page: "localization" }, select: { key: true, value: true } });
  const { timezone } = mergeSettings({ timezone: DEFAULT_TIME_ZONE }, settings);
  return { version: 1, workDate: date.toISOString().slice(0, 10), timeZone: timezone || DEFAULT_TIME_ZONE,
    shiftId: shift.id, shiftName: shift.name, shift: Object.fromEntries(shiftKeys.map(key => [key, shift[key]])) };
}

function calculatedFields(snapshot, checkIn, checkOut, asOf) {
  if (checkIn == null) fail(400, "Calculated attendance requires a check-in; absence and leave are resolved separately");
  const result = calculateAttendance({ workDate: snapshot.workDate, shift: snapshot.shift, timeZone: snapshot.timeZone, checkIn, checkOut, asOf });
  if (snapshot.window && Object.keys(result.window).some(key => result.window[key] !== snapshot.window[key])) conflict("Saved shift window differs from current timezone rules; review the record");
  return { checkIn: new Date(checkIn), checkOut: checkOut == null ? null : new Date(checkOut), status: result.status,
    workMinutes: result.workMinutes, calculationState: result.state, lateMinutes: result.lateMinutes,
    earlyExitMinutes: result.earlyExitMinutes, overtimeCandidateMinutes: result.overtimeCandidateMinutes,
    window: result.window };
}

async function createCalculated(db, companyId, body, asOf, trustedProof = null) {
  const date = workDate(body.date);
  const snapshot = await makeSnapshot(db, companyId, body.employeeId, date);
  await ensureNewWorkDate(db, companyId, body.employeeId, date);
  const { window, ...fields } = calculatedFields(snapshot, body.checkIn, body.checkOut, asOf);
  return db.attendance.create({ data: { companyId, employeeId: body.employeeId, date, ...fields,
    location: body.location || null, shiftSnapshot: { ...snapshot, window, ...(trustedProof && { checkInVerification: trustedProof }) } }, include: { employee: true } });
}

async function updateCalculated(db, companyId, existing, body, asOf, trustedProof = null) {
  if (body.calculationMode !== "SHIFT") conflict("Use SHIFT mode to update calculated attendance");
  if ((body.employeeId !== undefined && body.employeeId !== existing.employeeId) ||
    (body.date !== undefined && +workDate(body.date) !== +existing.date)) conflict("Calculated attendance employee and work date cannot be changed");
  if (body.checkIn !== undefined) conflict("Calculated check-in is immutable in this workflow; an audited correction is required");
  if (existing.checkOut && body.checkOut !== undefined) conflict("Completed attendance requires an audited correction");
  if (!existing.shiftSnapshot || existing.shiftSnapshot.version !== 1 || !existing.shiftSnapshot.window) conflict("Invalid historical shift snapshot");
  const { window, ...fields } = calculatedFields(existing.shiftSnapshot, existing.checkIn,
    body.checkOut !== undefined ? body.checkOut : existing.checkOut, asOf);
  return db.attendance.update({ where: { id: existing.id, companyId }, data: { ...fields,
    ...(trustedProof && { shiftSnapshot: { ...existing.shiftSnapshot, checkOutVerification: trustedProof } }),
    ...(body.location !== undefined && { location: body.location || null }) }, include: { employee: true } });
}

module.exports = { validateMode, attendanceTransaction, requireEmployee, guardManualTarget, createCalculated, updateCalculated, makeSnapshot, ensureNewWorkDate, calculatedFields };
