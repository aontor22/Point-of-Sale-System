const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");
const { hasPermission } = require("../../middleware/permission.middleware");
const { assertDelegation, roleKeys } = require("../role/role-security.service");
const { userTransaction, checkedTarget, deactivateAccount } = require("../user/user-security.service");

const REQUEST_STATUSES = new Set([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
  "CANCELLED",
]);

const ensureTable = async () => {};

const normalizeStatus = (value) => {
  const normalized = String(value || "PENDING").trim().toUpperCase();
  return REQUEST_STATUSES.has(normalized) ? normalized : "PENDING";
};

const normalizeRow = (row) => {
  if (!row) return null;
  return {
    id: row.id,
    companyId: row.companyId,
    userId: row.userId,
    userName: row.userName,
    userEmail: row.userEmail,
    roleName: row.roleName,
    reason: row.reason,
    status: row.status,
    reviewNote: row.reviewNote,
    reviewedById: row.reviewedById,
    reviewedAt: row.reviewedAt,
    requestedAt: row.requestedAt,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
};

const getCompanyWhere = (companyId, params) => {
  if (companyId) {
    params.push(companyId);
    return `"companyId" = $${params.length}`;
  }
  return `"companyId" IS NULL`;
};

const getDeleteAccountRequests = async (req, res, next) => {
  try {
    await ensureTable();

    const {
      search = "",
      status = "all",
      startDate,
      endDate,
      page = 1,
      limit = 20,
    } = req.query;

    const pageNumber = Math.max(Number(page || 1), 1);
    const limitNumber = Math.max(Number(limit || 20), 1);
    const skip = (pageNumber - 1) * limitNumber;

    const params = [];
    const conditions = [getCompanyWhere(req.user.companyId || null, params)];

    if (status && status !== "all") {
      params.push(normalizeStatus(status));
      conditions.push(`"status" = $${params.length}`);
    }

    if (search) {
      params.push(`%${String(search).trim()}%`);
      conditions.push(`(
        "userName" ILIKE $${params.length}
        OR "userEmail" ILIKE $${params.length}
        OR "roleName" ILIKE $${params.length}
        OR COALESCE("reason", '') ILIKE $${params.length}
      )`);
    }

    if (startDate) {
      params.push(new Date(startDate));
      conditions.push(`"requestedAt" >= $${params.length}`);
    }

    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      params.push(end);
      conditions.push(`"requestedAt" <= $${params.length}`);
    }

    const whereSql = conditions.join(" AND ");

    const countRows = await prisma.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS total FROM "DeleteAccountRequest" WHERE ${whereSql}`,
      ...params
    );

    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "DeleteAccountRequest"
       WHERE ${whereSql}
       ORDER BY "requestedAt" DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      ...params,
      limitNumber,
      skip
    );

    const statParams = [];
    const statWhere = getCompanyWhere(req.user.companyId || null, statParams);
    const statsRows = await prisma.$queryRawUnsafe(
      `SELECT "status", COUNT(*)::int AS count
       FROM "DeleteAccountRequest"
       WHERE ${statWhere}
       GROUP BY "status"`,
      ...statParams
    );

    const stats = {
      total: 0,
      pending: 0,
      approved: 0,
      rejected: 0,
      completed: 0,
      cancelled: 0,
    };

    statsRows.forEach((item) => {
      const key = String(item.status || "").toLowerCase();
      stats[key] = Number(item.count || 0);
      stats.total += Number(item.count || 0);
    });

    const total = Number(countRows?.[0]?.total || 0);

    return res.status(200).json({
      success: true,
      message: "Delete account requests fetched successfully",
      data: {
        requests: rows.map(normalizeRow),
        stats,
        pagination: {
          total,
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.max(1, Math.ceil(total / limitNumber)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const getDeleteAccountRequestById = async (req, res, next) => {
  try {
    await ensureTable();

    const params = [];
    const companyWhere = getCompanyWhere(req.user.companyId || null, params);
    params.push(req.params.id);

    const rows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "DeleteAccountRequest" WHERE ${companyWhere} AND "id" = $${params.length} LIMIT 1`,
      ...params
    );

    const request = rows?.[0];
    if (!request) {
      return res.status(404).json({ success: false, message: "Delete account request not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Delete account request fetched successfully",
      data: { request: normalizeRow(request) },
    });
  } catch (error) {
    next(error);
  }
};

const createDeleteAccountRequest = async (req, res, next) => {
  try {
    await ensureTable();

    const { userId, reason, status = "PENDING" } = req.body;

    if (!userId) {
      return res.status(400).json({ success: false, message: "User is required" });
    }

    const request = await userTransaction(prisma, req.user, "users.deletion-requests.create", async (tx, actor) => {
      if (normalizeStatus(status) !== "PENDING" && !hasPermission(actor, "users.deletion-requests.review")) throw Object.assign(new Error("Review permission is required for a non-pending request"), { statusCode: 403 });
      const user = await checkedTarget(tx, actor, userId);
      const duplicate = await tx.deleteAccountRequest.findFirst({ where: { userId: user.id, companyId: actor.companyId || null, status: { in: ["PENDING", "APPROVED"] } } });
      if (duplicate) throw Object.assign(new Error("This user already has an active delete account request"), { statusCode: 409 });
      return tx.deleteAccountRequest.create({ data: {
        id: randomUUID(), companyId: actor.companyId || null, userId: user.id,
        userName: user.fullName || "", userEmail: user.email || "", roleName: user.role?.name || user.roleType || "",
        reason: reason || null, status: normalizeStatus(status),
      } });
    });

    return res.status(201).json({
      success: true,
      message: "Delete account request created successfully",
      data: { request: normalizeRow(request) },
    });
  } catch (error) {
    next(error);
  }
};

const updateDeleteAccountRequestStatus = async (req, res, next) => {
  try {
    await ensureTable();

    const { status, reviewNote, deactivateUser = true } = req.body;
    const finalStatus = normalizeStatus(status);

    const request = await userTransaction(prisma, req.user, "users.deletion-requests.review", async (tx, actor) => {
      const existing = await tx.deleteAccountRequest.findFirst({ where: { id: req.params.id, companyId: actor.companyId || null } });
      if (!existing) throw Object.assign(new Error("Delete account request not found"), { statusCode: 404 });
      const target = existing.userId ? await checkedTarget(tx, actor, existing.userId) : null;
      if (finalStatus === "COMPLETED" && deactivateUser !== false && target) {
        if (!hasPermission(actor, "users.status.deactivate")) throw Object.assign(new Error("Account deactivation permission is required"), { statusCode: 403 });
        await deactivateAccount(tx, target);
      }
      return tx.deleteAccountRequest.update({ where: { id: existing.id }, data: {
        status: finalStatus, reviewNote: reviewNote || null, reviewedById: actor.id, reviewedAt: new Date(),
      } });
    });

    return res.status(200).json({
      success: true,
      message: "Delete account request updated successfully",
      data: { request: normalizeRow(request) },
    });
  } catch (error) {
    next(error);
  }
};

const deleteDeleteAccountRequest = async (req, res, next) => {
  try {
    await ensureTable();

    await userTransaction(prisma, req.user, "users.deletion-requests.delete", async (tx, actor) => {
      const existing = await tx.deleteAccountRequest.findFirst({ where: { id: req.params.id, companyId: actor.companyId || null } });
      if (!existing) throw Object.assign(new Error("Delete account request not found"), { statusCode: 404 });
      if (existing.userId) await checkedTarget(tx, actor, existing.userId);
      await tx.deleteAccountRequest.delete({ where: { id: existing.id } });
    });

    return res.status(200).json({
      success: true,
      message: "Delete account request removed successfully",
    });
  } catch (error) {
    next(error);
  }
};

const getDeletionRequestUserOptions = async (req, res, next) => {
  try {
    const users = await userTransaction(prisma, req.user, "users.deletion-requests.create", async (tx, actor) => {
      const rows = await tx.user.findMany({ where: { companyId: actor.companyId || null, id: { not: actor.id }, roleType: { not: "SUPER_ADMIN" }, status: { not: "SUSPENDED" }, ownedCompany: { is: null } }, orderBy: [{ fullName: "asc" }, { id: "asc" }], take: 500, select: { id: true, fullName: true, email: true, roleType: true, role: { select: { companyId: true, permissions: { include: { permission: true } } } } } });
      return rows.filter(target => {
        if (actor.roleType === "SUPER_ADMIN") return true;
        if (target.roleType === "ADMIN" && actor.roleType !== "ADMIN") return false;
        if (target.role && target.role.companyId !== null && target.role.companyId !== actor.companyId) return false;
        try { if (target.role) assertDelegation(actor, roleKeys(target.role)); return true; } catch (error) { if (error.statusCode === 403) return false; throw error; }
      }).map(({ id, fullName, email }) => ({ id, fullName, email }));
    });
    return res.status(200).json({ success: true, data: { users } });
  } catch (error) { next(error); }
};

module.exports = {
  getDeletionRequestUserOptions,
  getDeleteAccountRequests,
  getDeleteAccountRequestById,
  createDeleteAccountRequest,
  updateDeleteAccountRequestStatus,
  deleteDeleteAccountRequest,
};
