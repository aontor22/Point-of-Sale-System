"use strict";
const { previewRow } = require("./payroll-attendance-preview.service");
const fail = (statusCode, message) => { throw Object.assign(new Error(message), { statusCode }); };
const validId = value => typeof value === "string" && /^[A-Za-z0-9_-]{1,128}$/.test(value);
const select = { id: true, attendanceId: true, candidateMinutes: true, approvedMinutes: true,
  decision: true, reason: true, decidedById: true, decidedAt: true };

function validateDecision(body) {
  if (!body || typeof body !== "object" || Array.isArray(body) ||
      Object.keys(body).some(key => !["decision", "approvedMinutes", "reason"].includes(key))) fail(400, "Invalid overtime decision fields");
  const { decision, approvedMinutes, reason } = body;
  if (!["APPROVED", "REJECTED"].includes(decision) || !Number.isSafeInteger(approvedMinutes) ||
      approvedMinutes < 0 || approvedMinutes > 720 || (decision === "APPROVED" ? approvedMinutes === 0 : approvedMinutes !== 0) ||
      typeof reason !== "string" || !reason.trim() || [...reason.trim()].length > 500 || /[\u0000-\u001f\u007f]/.test(reason)) fail(400, "Invalid overtime decision, minutes or reason");
  return { decision, approvedMinutes, reason: reason.trim() };
}

async function overtimeDecision(db, { companyId, attendanceId, actorId, authVersion, asOf, body }) {
  if (!validId(companyId)) fail(403, "Company context required");
  if (!validId(attendanceId)) fail(400, "Invalid attendance ID");
  if (!(asOf instanceof Date) || !Number.isFinite(+asOf)) throw new Error("Server clock required");
  const writing = body !== undefined;
  const input = writing ? validateDecision(body) : null;
  if (writing && (!validId(actorId) || !Number.isInteger(authVersion))) fail(403, "Active reviewer required");
  try {
    return await db.$transaction(async tx => {
      const row = await tx.attendance.findFirst({ where: { id: attendanceId, companyId } });
      if (!row) fail(404, "Attendance not found");
      const employee = await tx.employee.findFirst({ where: { id: row.employeeId, companyId }, select: { id: true } });
      if (!employee) fail(409, "Attendance employee requires company-scope review");
      const checked = previewRow(row, asOf);
      const candidateMinutes = checked.state === "COMPLETED" ? checked.overtimeCandidateMinutes : null;
      const eligible = Number.isSafeInteger(candidateMinutes) && candidateMinutes > 0 && candidateMinutes <= 720;
      const where = { companyId, employeeId: employee.id, attendanceId };
      const existing = await tx.attendanceOvertimeDecision.findFirst({ where, select });
      if (!writing) return { record: checked, eligible: eligible && !existing, decision: existing, payable: false };
      const actor = await tx.user.findFirst({ where: { id: actorId, companyId, status: "ACTIVE", authVersion }, select: { id: true, employeeId: true } });
      if (!actor || actor.employeeId === employee.id) fail(403, "An active reviewer other than the employee is required");
      if (!eligible) fail(409, "Attendance has no valid completed overtime candidate");
      if (input.approvedMinutes > candidateMinutes) fail(400, "Approved minutes exceed the validated candidate");
      if (existing) {
        if (existing.decidedById !== actor.id || existing.candidateMinutes !== candidateMinutes ||
            Object.keys(input).some(key => existing[key] !== input[key])) fail(409, "Overtime decision is final; review the existing decision");
        return { record: checked, eligible: false, decision: existing, payable: false, created: false };
      }
      const decision = await tx.attendanceOvertimeDecision.create({ data: { ...where, ...input, candidateMinutes, decidedById: actor.id, decidedAt: asOf }, select });
      return { record: checked, eligible: false, decision, payable: false, created: true };
    }, { isolationLevel: writing ? "Serializable" : "RepeatableRead" });
  } catch (error) {
    if (["P2002", "P2034"].includes(error.code)) fail(409, "Overtime decision changed concurrently; refresh and retry");
    throw error;
  }
}

async function handle(req, res, next, writing) {
  try {
    res.setHeader("Cache-Control", "no-store");
    const data = await overtimeDecision(require("../../config/prisma"), { companyId: req.user?.companyId,
      attendanceId: req.params.id, actorId: req.user?.id, authVersion: req.user?.authVersion, asOf: new Date(),
      body: writing ? (req.body ?? null) : undefined });
    return res.status(data.created ? 201 : 200).json({ success: true, data });
  } catch (error) { next(error); }
}
const getOvertimeDecision = (req, res, next) => handle(req, res, next, false);
const createOvertimeDecision = (req, res, next) => handle(req, res, next, true);
module.exports = { validateDecision, overtimeDecision, getOvertimeDecision, createOvertimeDecision };
