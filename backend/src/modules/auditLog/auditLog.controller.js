const prisma = require("../../config/prisma");
const { createAuditLog } = require("../../utils/auditLog");
const { getSettingsValues } = require("../../utils/settingsPolicy");

const toInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const buildDateFilter = (from, to) => {
  const filter = {};
  if (from) {
    const date = new Date(from);
    if (!Number.isNaN(date.getTime())) filter.gte = date;
  }
  if (to) {
    const date = new Date(to);
    if (!Number.isNaN(date.getTime())) filter.lte = date;
  }
  return Object.keys(filter).length ? filter : undefined;
};

const buildWhere = (req) => {
  const { search, module, action, status, from, to, userId } = req.query;
  const where = {};

  if (req.user?.roleType !== "SUPER_ADMIN") {
    where.companyId = req.user?.companyId || null;
  } else if (req.query.companyId) {
    where.companyId = String(req.query.companyId);
  }

  if (module && module !== "all") where.module = { contains: String(module), mode: "insensitive" };
  if (action && action !== "all") where.action = { contains: String(action), mode: "insensitive" };
  if (status && status !== "all") where.status = String(status).toUpperCase();
  if (userId) where.userId = String(userId);

  const dateFilter = buildDateFilter(from, to);
  if (dateFilter) where.createdAt = dateFilter;

  if (search) {
    const q = String(search).trim();
    where.OR = [
      { module: { contains: q, mode: "insensitive" } },
      { action: { contains: q, mode: "insensitive" } },
      { userName: { contains: q, mode: "insensitive" } },
      { roleName: { contains: q, mode: "insensitive" } },
      { description: { contains: q, mode: "insensitive" } },
      { path: { contains: q, mode: "insensitive" } },
      { entityType: { contains: q, mode: "insensitive" } },
      { entityId: { contains: q, mode: "insensitive" } },
    ];
  }

  return where;
};

const getAuditLogs = async (req, res, next) => {
  try {
    const page = toInt(req.query.page, 1);
    const limit = Math.min(toInt(req.query.limit, 20), 100);
    const skip = (page - 1) * limit;
    const where = buildWhere(req);

    const [total, logs, statusRows, moduleRows, actionRows] = await Promise.all([
      prisma.auditLog.count({ where }),
      prisma.auditLog.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip,
        take: limit,
      }),
      prisma.auditLog.groupBy({
        by: ["status"],
        where,
        _count: { status: true },
      }),
      prisma.auditLog.groupBy({
        by: ["module"],
        where: req.user?.roleType !== "SUPER_ADMIN" ? { companyId: req.user?.companyId || null } : {},
        _count: { module: true },
        orderBy: { _count: { module: "desc" } },
        take: 20,
      }),
      prisma.auditLog.groupBy({
        by: ["action"],
        where: req.user?.roleType !== "SUPER_ADMIN" ? { companyId: req.user?.companyId || null } : {},
        _count: { action: true },
        orderBy: { _count: { action: "desc" } },
        take: 20,
      }),
    ]);

    const stats = statusRows.reduce(
      (acc, item) => {
        const key = String(item.status || "UNKNOWN").toLowerCase();
        acc[key] = item._count.status;
        acc.total += item._count.status;
        return acc;
      },
      { total: 0, success: 0, failed: 0 }
    );

    res.status(200).json({
      success: true,
      message: "Audit logs fetched successfully",
      data: {
        logs,
        stats,
        modules: moduleRows.map((item) => ({ name: item.module, count: item._count.module })),
        actions: actionRows.map((item) => ({ name: item.action, count: item._count.action })),
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const deleteAuditLog = async (req, res, next) => {
  try {
    const where = {
      id: req.params.id,
      ...(req.user?.roleType !== "SUPER_ADMIN" ? { companyId: req.user?.companyId || null } : {}),
    };

    const existing = await prisma.auditLog.findFirst({ where });
    if (!existing) {
      return res.status(404).json({ success: false, message: "Audit log not found" });
    }

    await prisma.auditLog.delete({ where: { id: existing.id } });
    await createAuditLog({
      req,
      module: "Audit Logs",
      action: "Delete",
      entityType: "auditLog",
      entityId: existing.id,
      description: "Audit log deleted",
    });

    res.status(200).json({ success: true, message: "Audit log deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const pruneAuditLogs = async (req, res, next) => {
  try {
    const configured = await getSettingsValues({
      companyId: req.user?.companyId,
      section: "system",
      page: "audit-log",
      defaults: { auditRetentionDays: 90 },
    });
    const requestedDays = req.body?.olderThanDays ?? req.query?.olderThanDays;
    const days = Math.max(
      toInt(requestedDays, toInt(configured.auditRetentionDays, 90)),
      1
    );
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    const where = {
      createdAt: { lt: cutoff },
      ...(req.user?.roleType !== "SUPER_ADMIN" ? { companyId: req.user?.companyId || null } : {}),
    };

    const result = await prisma.auditLog.deleteMany({ where });
    await createAuditLog({
      req,
      module: "Audit Logs",
      action: "Prune",
      description: `Deleted audit logs older than ${days} days`,
      metadata: { olderThanDays: days, deletedCount: result.count },
    });

    res.status(200).json({
      success: true,
      message: "Old audit logs deleted successfully",
      data: { deletedCount: result.count, olderThanDays: days },
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getAuditLogs,
  deleteAuditLog,
  pruneAuditLogs,
};
