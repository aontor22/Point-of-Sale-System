const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");

let tablesReady = false;

const ensureTables = async () => {
  if (tablesReady) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "UserNotification" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT,
      "userId" TEXT,
      "title" TEXT NOT NULL DEFAULT '',
      "message" TEXT,
      "type" TEXT NOT NULL DEFAULT 'INFO',
      "link" TEXT,
      "isRead" BOOLEAN NOT NULL DEFAULT false,
      "createdById" TEXT,
      "readAt" TIMESTAMP(3),
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "UserMessage" (
      "id" TEXT PRIMARY KEY,
      "companyId" TEXT,
      "fromUserId" TEXT,
      "fromName" TEXT,
      "fromEmail" TEXT,
      "toUserId" TEXT,
      "toName" TEXT,
      "toEmail" TEXT,
      "subject" TEXT NOT NULL DEFAULT '',
      "message" TEXT,
      "isRead" BOOLEAN NOT NULL DEFAULT false,
      "readAt" TIMESTAMP(3),
      "sentAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);

  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "UserNotification_company_user_idx" ON "UserNotification" ("companyId", "userId");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "UserNotification_read_idx" ON "UserNotification" ("isRead");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "UserMessage_company_to_idx" ON "UserMessage" ("companyId", "toUserId");`);
  await prisma.$executeRawUnsafe(`CREATE INDEX IF NOT EXISTS "UserMessage_read_idx" ON "UserMessage" ("isRead");`);

  tablesReady = true;
};

const normalizeNotification = (row) => ({
  id: row.id,
  companyId: row.companyId,
  userId: row.userId,
  title: row.title,
  message: row.message,
  type: row.type,
  link: row.link,
  isRead: Boolean(row.isRead),
  createdById: row.createdById,
  readAt: row.readAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const normalizeMessage = (row) => ({
  id: row.id,
  companyId: row.companyId,
  fromUserId: row.fromUserId,
  fromName: row.fromName,
  fromEmail: row.fromEmail,
  toUserId: row.toUserId,
  toName: row.toName,
  toEmail: row.toEmail,
  subject: row.subject,
  message: row.message,
  isRead: Boolean(row.isRead),
  readAt: row.readAt,
  sentAt: row.sentAt,
  createdAt: row.createdAt,
  updatedAt: row.updatedAt,
});

const getCompanyAccessWhere = (companyId, params, alias = "") => {
  const prefix = alias ? `${alias}.` : "";
  if (companyId) {
    params.push(companyId);
    return `(${prefix}"companyId" = $${params.length} OR ${prefix}"companyId" IS NULL)`;
  }
  return `${prefix}"companyId" IS NULL`;
};

const getUserAccessWhere = (userId, params, column = "userId", includeGlobal = true) => {
  params.push(userId);
  if (includeGlobal) {
    return `("${column}" = $${params.length} OR "${column}" IS NULL)`;
  }
  return `"${column}" = $${params.length}`;
};

const getNotifications = async (req, res, next) => {
  try {
    await ensureTables();

    const { unreadOnly = "false", page = 1, limit = 10 } = req.query;
    const pageNumber = Math.max(Number(page || 1), 1);
    const limitNumber = Math.min(Math.max(Number(limit || 10), 1), 100);
    const skip = (pageNumber - 1) * limitNumber;

    const params = [];
    const conditions = [
      getCompanyAccessWhere(req.user.companyId || null, params),
      getUserAccessWhere(req.user.id, params, "userId", true),
    ];

    if (String(unreadOnly).toLowerCase() === "true") {
      conditions.push(`"isRead" = false`);
    }

    const whereSql = conditions.join(" AND ");

    const [countRows, unreadRows, rows] = await Promise.all([
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total FROM "UserNotification" WHERE ${whereSql}`, ...params),
      prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS total FROM "UserNotification" WHERE ${conditions
          .filter((condition) => condition !== `"isRead" = false`)
          .join(" AND ")} AND "isRead" = false`,
        ...params
      ),
      prisma.$queryRawUnsafe(
        `SELECT * FROM "UserNotification"
         WHERE ${whereSql}
         ORDER BY "createdAt" DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        ...params,
        limitNumber,
        skip
      ),
    ]);

    return res.status(200).json({
      success: true,
      message: "Notifications fetched successfully",
      data: {
        notifications: rows.map(normalizeNotification),
        unreadCount: Number(unreadRows?.[0]?.total || 0),
        pagination: {
          total: Number(countRows?.[0]?.total || 0),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.max(1, Math.ceil(Number(countRows?.[0]?.total || 0) / limitNumber)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const createNotification = async (req, res, next) => {
  try {
    await ensureTables();

    const { title, message, type = "INFO", link = null, userId = null } = req.body;

    if (!title) {
      return res.status(400).json({ success: false, message: "Notification title is required" });
    }

    if (userId) {
      const targetUser = await prisma.user.findFirst({
        where: { id: userId, companyId: req.user.companyId || null },
      });
      if (!targetUser) {
        return res.status(404).json({ success: false, message: "Target user not found" });
      }
    }

    const id = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO "UserNotification"
       ("id", "companyId", "userId", "title", "message", "type", "link", "createdById")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
      id,
      req.user.companyId || null,
      userId || req.user.id,
      String(title),
      message ? String(message) : null,
      String(type || "INFO").toUpperCase(),
      link || null,
      req.user.id
    );

    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "UserNotification" WHERE "id" = $1`, id);

    return res.status(201).json({
      success: true,
      message: "Notification created successfully",
      data: { notification: normalizeNotification(rows[0]) },
    });
  } catch (error) {
    next(error);
  }
};

const markNotificationRead = async (req, res, next) => {
  try {
    await ensureTables();

    const params = [];
    const whereSql = [
      getCompanyAccessWhere(req.user.companyId || null, params),
      getUserAccessWhere(req.user.id, params, "userId", true),
    ].join(" AND ");
    params.push(req.params.id);

    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "UserNotification"
       SET "isRead" = true, "readAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
       WHERE ${whereSql} AND "id" = $${params.length}
       RETURNING *`,
      ...params
    );

    if (!rows?.[0]) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: { notification: normalizeNotification(rows[0]) },
    });
  } catch (error) {
    next(error);
  }
};

const markAllNotificationsRead = async (req, res, next) => {
  try {
    await ensureTables();

    const params = [];
    const whereSql = [
      getCompanyAccessWhere(req.user.companyId || null, params),
      getUserAccessWhere(req.user.id, params, "userId", true),
    ].join(" AND ");

    await prisma.$executeRawUnsafe(
      `UPDATE "UserNotification"
       SET "isRead" = true, "readAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
       WHERE ${whereSql}`,
      ...params
    );

    return res.status(200).json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    next(error);
  }
};

const deleteNotification = async (req, res, next) => {
  try {
    await ensureTables();

    const params = [];
    const whereSql = [
      getCompanyAccessWhere(req.user.companyId || null, params),
      getUserAccessWhere(req.user.id, params, "userId", true),
    ].join(" AND ");
    params.push(req.params.id);

    const rows = await prisma.$queryRawUnsafe(
      `DELETE FROM "UserNotification" WHERE ${whereSql} AND "id" = $${params.length} RETURNING "id"`,
      ...params
    );

    if (!rows?.[0]) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    return res.status(200).json({ success: true, message: "Notification deleted successfully" });
  } catch (error) {
    next(error);
  }
};

const getMessageRecipients = async (req, res, next) => {
  try {
    const { search = "", limit = 50 } = req.query;
    const safeLimit = Math.min(Math.max(Number(limit || 50), 1), 100);
    const searchValue = String(search || "").trim();

    const users = await prisma.user.findMany({
      where: {
        companyId: req.user.companyId || null,
        ...(searchValue && {
          OR: [
            { fullName: { contains: searchValue, mode: "insensitive" } },
            { email: { contains: searchValue, mode: "insensitive" } },
            { phone: { contains: searchValue, mode: "insensitive" } },
            { userNo: { contains: searchValue, mode: "insensitive" } },
          ],
        }),
      },
      take: safeLimit,
      orderBy: [{ fullName: "asc" }, { email: "asc" }],
      select: {
        id: true,
        fullName: true,
        email: true,
        avatar: true,
        status: true,
        roleType: true,
        role: { select: { name: true, slug: true } },
      },
    });

    return res.status(200).json({
      success: true,
      message: "Message recipients fetched successfully",
      data: {
        recipients: users
          .filter((user) => user.email)
          .map((user) => ({
            id: user.id,
            name: user.fullName || user.email,
            email: user.email,
            avatar: user.avatar || "",
            status: user.status,
            role: user.role?.name || user.roleType || "",
          })),
      },
    });
  } catch (error) {
    next(error);
  }
};

const getMessages = async (req, res, next) => {
  try {
    await ensureTables();

    const { unreadOnly = "false", page = 1, limit = 10 } = req.query;
    const pageNumber = Math.max(Number(page || 1), 1);
    const limitNumber = Math.min(Math.max(Number(limit || 10), 1), 100);
    const skip = (pageNumber - 1) * limitNumber;

    const params = [];
    const conditions = [
      getCompanyAccessWhere(req.user.companyId || null, params),
    ];
    params.push(req.user.id);
    conditions.push(`("toUserId" = $${params.length} OR "fromUserId" = $${params.length})`);

    if (String(unreadOnly).toLowerCase() === "true") {
      conditions.push(`"toUserId" = $${params.length}`);
      conditions.push(`"isRead" = false`);
    }

    const whereSql = conditions.join(" AND ");

    const unreadParams = [];
    const unreadCompanyWhere = getCompanyAccessWhere(req.user.companyId || null, unreadParams);
    unreadParams.push(req.user.id);

    const [countRows, unreadRows, rows] = await Promise.all([
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total FROM "UserMessage" WHERE ${whereSql}`, ...params),
      prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS total FROM "UserMessage"
         WHERE ${unreadCompanyWhere} AND "toUserId" = $${unreadParams.length} AND "isRead" = false`,
        ...unreadParams
      ),
      prisma.$queryRawUnsafe(
        `SELECT * FROM "UserMessage"
         WHERE ${whereSql}
         ORDER BY "sentAt" DESC
         LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
        ...params,
        limitNumber,
        skip
      ),
    ]);

    return res.status(200).json({
      success: true,
      message: "Messages fetched successfully",
      data: {
        messages: rows.map(normalizeMessage),
        unreadCount: Number(unreadRows?.[0]?.total || 0),
        pagination: {
          total: Number(countRows?.[0]?.total || 0),
          page: pageNumber,
          limit: limitNumber,
          totalPages: Math.max(1, Math.ceil(Number(countRows?.[0]?.total || 0) / limitNumber)),
        },
      },
    });
  } catch (error) {
    next(error);
  }
};

const createMessage = async (req, res, next) => {
  try {
    await ensureTables();

    const { toUserId, toEmail, subject, message } = req.body;

    if (!subject || !message) {
      return res.status(400).json({ success: false, message: "Subject and message are required" });
    }

    let targetUser = null;

    if (toUserId) {
      targetUser = await prisma.user.findFirst({
        where: { id: toUserId, companyId: req.user.companyId || null },
      });
    } else if (toEmail) {
      targetUser = await prisma.user.findFirst({
        where: {
          email: String(toEmail).trim().toLowerCase(),
          companyId: req.user.companyId || null,
        },
      });
    }

    if (!targetUser) {
      targetUser = req.user;
    }

    const id = randomUUID();
    await prisma.$executeRawUnsafe(
      `INSERT INTO "UserMessage"
       ("id", "companyId", "fromUserId", "fromName", "fromEmail", "toUserId", "toName", "toEmail", "subject", "message")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      id,
      req.user.companyId || null,
      req.user.id,
      req.user.fullName,
      req.user.email,
      targetUser.id,
      targetUser.fullName,
      targetUser.email,
      String(subject),
      String(message)
    );

    const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "UserMessage" WHERE "id" = $1`, id);

    return res.status(201).json({
      success: true,
      message: "Message sent successfully",
      data: { message: normalizeMessage(rows[0]) },
    });
  } catch (error) {
    next(error);
  }
};

const markMessageRead = async (req, res, next) => {
  try {
    await ensureTables();

    const params = [];
    const companyWhere = getCompanyAccessWhere(req.user.companyId || null, params);
    params.push(req.user.id);
    params.push(req.params.id);

    const rows = await prisma.$queryRawUnsafe(
      `UPDATE "UserMessage"
       SET "isRead" = true, "readAt" = CURRENT_TIMESTAMP, "updatedAt" = CURRENT_TIMESTAMP
       WHERE ${companyWhere} AND "toUserId" = $${params.length - 1} AND "id" = $${params.length}
       RETURNING *`,
      ...params
    );

    if (!rows?.[0]) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    return res.status(200).json({
      success: true,
      message: "Message marked as read",
      data: { message: normalizeMessage(rows[0]) },
    });
  } catch (error) {
    next(error);
  }
};

const deleteMessage = async (req, res, next) => {
  try {
    await ensureTables();

    const params = [];
    const companyWhere = getCompanyAccessWhere(req.user.companyId || null, params);
    params.push(req.user.id);
    params.push(req.params.id);

    const rows = await prisma.$queryRawUnsafe(
      `DELETE FROM "UserMessage"
       WHERE ${companyWhere} AND ("toUserId" = $${params.length - 1} OR "fromUserId" = $${params.length - 1}) AND "id" = $${params.length}
       RETURNING "id"`,
      ...params
    );

    if (!rows?.[0]) {
      return res.status(404).json({ success: false, message: "Message not found" });
    }

    return res.status(200).json({ success: true, message: "Message deleted successfully" });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getNotifications,
  createNotification,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  getMessages,
  getMessageRecipients,
  createMessage,
  markMessageRead,
  deleteMessage,
};
