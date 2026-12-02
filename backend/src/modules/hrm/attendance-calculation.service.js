"use strict";

// Pure calculation: no database, request, browser timezone or wall-clock dependency.
// Callers must supply a trusted asOf and the applicable historical shift snapshot.
const MINUTE = 60000;
const DAY = 86400000;
const DEFAULT_TIME_ZONE = "Asia/Dhaka";

function invalid(message, code = "INVALID_ATTENDANCE_INPUT") {
  const error = new Error(message);
  error.code = code;
  error.statusCode = 400;
  throw error;
}

function calendarDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) invalid("Work date must be YYYY-MM-DD");
  const date = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== value) invalid("Invalid work date");
  return date.getTime();
}

function clockMinutes(value) {
  if (typeof value !== "string" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) invalid("Shift times must be HH:mm");
  const [h, m] = value.split(":").map(Number);
  return h * 60 + m;
}

function integer(value, name, max) {
  if (!Number.isInteger(value) || value < 0 || value > max) invalid(`${name} must be an integer from 0 to ${max}`);
  return value;
}

function instant(value, label, optional = false) {
  if (optional && (value === null || value === undefined)) return null;
  // Require an explicit UTC offset for strings; never parse a browser-local timestamp.
  if (!(value instanceof Date) && (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value))) invalid(`${label} must be a Date or ISO timestamp with offset`);
  if (typeof value === "string") calendarDate(value.slice(0, 10));
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) invalid(`Invalid ${label}`);
  return time;
}

function formatterFor(timeZone) {
  if (typeof timeZone !== "string" || !timeZone.trim()) invalid("Invalid shift timezone");
  try {
    return new Intl.DateTimeFormat("en-GB", {
      timeZone, calendar: "iso8601", numberingSystem: "latn", hourCycle: "h23",
      year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit",
    });
  } catch { invalid("Invalid shift timezone"); }
}

function localAsUtc(formatter, epoch) {
  const p = Object.fromEntries(formatter.formatToParts(epoch).map(({ type, value }) => [type, value]));
  return Date.parse(`${p.year.padStart(4, "0")}-${p.month}-${p.day}T${p.hour}:${p.minute}:${p.second}Z`);
}

// Resolve a local wall-clock instant. Reject ambiguous or nonexistent DST times
// instead of silently choosing the wrong shift. Offset candidates are sampled
// around the requested date, including both sides of ordinary DST transitions.
function zonedInstant(formatter, wall) {
  const offsets = new Set();
  for (const delta of [-36, -24, -12, 0, 12, 24, 36]) {
    const sample = wall + delta * 60 * MINUTE;
    offsets.add(localAsUtc(formatter, sample) - sample);
  }
  const matches = [...offsets].map(offset => wall - offset).filter(epoch => localAsUtc(formatter, epoch) === wall);
  if (matches.length !== 1) invalid("Shift time is ambiguous or nonexistent in the selected timezone", "AMBIGUOUS_SHIFT_TIME");
  return matches[0];
}

function buildShiftWindow({ workDate, shift, timeZone = DEFAULT_TIME_ZONE }) {
  if (!shift || typeof shift !== "object" || Array.isArray(shift)) invalid("A shift snapshot is required");
  const date = calendarDate(workDate);
  const start = clockMinutes(shift.startTime);
  const end = clockMinutes(shift.endTime);
  if (start === end) invalid("Shift start and end must differ");
  const overnight = end < start;
  const fmt = formatterFor(timeZone);
  const startMs = zonedInstant(fmt, date + start * MINUTE);
  const endMs = zonedInstant(fmt, date + end * MINUTE + (overnight ? DAY : 0));
  const duration = (endMs - startMs) / MINUTE;
  if (!Number.isInteger(duration) || duration <= 0) invalid("Invalid shift duration");
  const early = integer(shift.earlyCheckInMinutes, "Early check-in", 120);
  const grace = integer(shift.lateGraceMinutes, "Entry grace", 120);
  const late = integer(shift.maxLateCheckInMinutes, "Maximum late check-in", 720);
  const exit = integer(shift.earlyExitGraceMinutes, "Early exit grace", 120);
  const checkout = integer(shift.maxLateCheckOutMinutes, "Maximum late check-out", 720);
  const breakMinutes = integer(shift.breakMinutes, "Break", 1440);
  if (grace > late || late >= duration || exit > duration || breakMinutes >= duration) invalid("Attendance policy is incompatible with the shift duration", "INVALID_SHIFT_POLICY");
  return {
    workDate, timeZone, overnight, breakMinutes, startMs, endMs,
    checkInOpensMs: startMs - early * MINUTE,
    onTimeUntilMs: startMs + grace * MINUTE,
    checkInClosesMs: startMs + late * MINUTE,
    earlyExitUntilMs: endMs - exit * MINUTE,
    checkOutClosesMs: endMs + checkout * MINUTE,
    scheduledWorkMinutes: duration - breakMinutes,
  };
}

const ceilMinutes = ms => Math.ceil(Math.max(0, ms) / MINUTE);

function calculateAttendance({ workDate, shift, timeZone = DEFAULT_TIME_ZONE, checkIn, checkOut, asOf }) {
  const window = buildShiftWindow({ workDate, shift, timeZone });
  const now = instant(asOf, "asOf");
  const entry = instant(checkIn, "check-in", true);
  const exit = instant(checkOut, "check-out", true);
  if (entry === null && exit !== null) invalid("Check-out requires check-in", "CHECK_IN_REQUIRED");
  if ((entry !== null && entry > now) || (exit !== null && exit > now)) invalid("Punches cannot be in the future", "FUTURE_PUNCH");
  if (entry !== null && (entry < window.checkInOpensMs || entry > window.checkInClosesMs)) invalid("Check-in is outside the allowed window", "CHECK_IN_OUTSIDE_WINDOW");
  if (exit !== null && exit <= entry) invalid("Check-out must be later than check-in", "INVALID_PUNCH_ORDER");
  if (exit !== null && exit > window.checkOutClosesMs) invalid("Check-out is outside the allowed window", "CHECK_OUT_OUTSIDE_WINDOW");
  const isLate = entry !== null && entry > window.onTimeUntilMs;
  const isEarlyExit = exit !== null && exit < window.earlyExitUntilMs;
  // Fixed scheduled break; clamp at zero. Actual break tracking is a later feature.
  const elapsedMinutes = exit === null ? null : Math.floor((exit - entry) / MINUTE);
  const workMinutes = elapsedMinutes === null ? null : Math.max(0, elapsedMinutes - window.breakMinutes);
  const overtimeCandidateMinutes = exit === null ? null : Math.min(
    Math.floor(Math.max(0, exit - window.endMs) / MINUTE),
    Math.max(0, workMinutes - window.scheduledWorkMinutes)
  );
  return {
    // PENDING and MISSING_CHECK_OUT are engine states, not existing Prisma enum values.
    state: entry === null ? (now > window.checkInClosesMs ? "ABSENT" : "PENDING")
      : exit === null ? (now > window.checkOutClosesMs ? "MISSING_CHECK_OUT" : "CHECKED_IN") : "COMPLETED",
    // Absence is provisional until leave/holiday resolution; never auto-write from this service.
    status: entry === null ? (now > window.checkInClosesMs ? "ABSENT" : null) : isLate ? "LATE" : "PRESENT",
    isLate, isEarlyExit,
    lateMinutes: entry === null ? null : isLate ? ceilMinutes(entry - window.startMs) : 0,
    earlyExitMinutes: exit === null ? null : isEarlyExit ? ceilMinutes(window.endMs - exit) : 0,
    elapsedMinutes, workMinutes, overtimeCandidateMinutes,
    window,
  };
}

module.exports = { DEFAULT_TIME_ZONE, buildShiftWindow, calculateAttendance };
