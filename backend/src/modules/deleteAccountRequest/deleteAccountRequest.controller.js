const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");

const REQUEST_STATUSES = new Set([
  "PENDING",
  "APPROVED",
  "REJECTED",
  "COMPLETED",
  "CANCELLED",
]);

let tableReady = false;

const ensureTable = async () => {
  if (tableReady) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "DeleteAccountRequest" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT,
      "userId" TEXT,
      "userName" TEXT NOT NULL DEFAULT '',
      "userEmail" TEXT NOT NULL DEFAULT '',
      "roleName" TEXT,
      "reason" TEXT,
      "status" TEXT NOT NULL DEFAULT 'PENDING',
      "reviewNote" TEXT,
      "reviewedById" TEXT,
      "reviewedAt" TIMESTAMP(3),
      "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "DeleteAccountRequest_companyId_idx"
    ON "DeleteAccountRequest" ("companyId");
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "DeleteAccountRequest_status_idx"
    ON "DeleteAccountRequest" ("status");
  `);

  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "DeleteAccountRequest_userId_idx"
    ON "DeleteAccountRequest" ("userId");
  `);

  tableReady = true;
};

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

    const user = await prisma.user.findFirst({
      where: {
        id: userId,
        companyId: req.user.companyId || null,
      },
      include: { role: true },
    });

    if (!user) {
      return res.status(404).json({ success: false, message: "Selected user not found" });
    }

    const duplicate = await prisma.$queryRawUnsafe(
      `SELECT "id" FROM "DeleteAccountRequest"
       WHERE "userId" = $1 AND "companyId" ${req.user.companyId ? "= $2" : "IS NULL"}
       AND "status" IN ('PENDING','APPROVED')
       LIMIT 1`,
      ...(req.user.companyId ? [user.id, req.user.companyId] : [user.id])
    );

    if (duplicate?.[0]) {
      return res.status(409).json({
        success: false,
        message: "This user already has an active delete account request",
      });
    }

    const id = randomUUID();
    const finalStatus = normalizeStatus(status);

    const rows = await prisma.$queryRawUnsafe(
      `INSERT INTO "DeleteAccountRequest" (
        "id", "companyId", "userId", "userName", "userEmail", "roleName", "reason", "status", "requestedAt", "createdAt", "updatedAt"
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
      RETURNING *`,
      id,
      req.user.companyId || null,
      user.id,
      user.fullName || "",
      user.email || "",
      user.role?.name || user.roleType || "",
      reason || null,
      finalStatus
    );

    return res.status(201).json({
      success: true,
      message: "Delete account request created successfully",
      data: { request: normalizeRow(rows?.[0]) },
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

    const params = [];
    const companyWhere = getCompanyWhere(req.user.companyId || null, params);
    params.push(req.params.id);

    const existingRows = await prisma.$queryRawUnsafe(
      `SELECT * FROM "DeleteAccountRequest" WHERE ${companyWhere} AND "id" = $${params.length} LIMIT 1`,
      ...params
    );

    const existing = existingRows?.[0];
    if (!existing) {
      return res.status(404).json({ success: false, message: "Delete account request not found" });
    }

    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "DeleteAccountRequest"
       SET "status" = $1,
           "reviewNote" = $2,
           "reviewedById" = $3,
           "reviewedAt" = CURRENT_TIMESTAMP,
           "updatedAt" = CURRENT_TIMESTAMP
       WHERE "id" = $4
       RETURNING *`,
      finalStatus,
      reviewNote || null,
      req.user.id,
      req.params.id
    );

    if (finalStatus === "COMPLETED" && deactivateUser !== false && existing.userId) {
      await prisma.user.updateMany({
        where: {
          id: existing.userId,
          companyId: req.user.companyId || null,
        },
        data: { status: "INACTIVE" },
      });
    }

    return res.status(200).json({
      success: true,
      message: "Delete account request updated successfully",
      data: { request: normalizeRow(rows?.[0]) },
    });
  } catch (error) {
    next(error);
  }
};

const deleteDeleteAccountRequest = async (req, res, next) => {
  try {
    await ensureTable();

    const params = [];
    const companyWhere = getCompanyWhere(req.user.companyId || null, params);
    params.push(req.params.id);

    const rows = await prisma.$queryRawUnsafe(
      `DELETE FROM "DeleteAccountRequest"
       WHERE ${companyWhere} AND "id" = $${params.length}
       RETURNING "id"`,
      ...params
    );

    if (!rows?.[0]) {
      return res.status(404).json({ success: false, message: "Delete account request not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Delete account request removed successfully",
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getDeleteAccountRequests,
  getDeleteAccountRequestById,
  createDeleteAccountRequest,
  updateDeleteAccountRequestStatus,
  deleteDeleteAccountRequest,
};
