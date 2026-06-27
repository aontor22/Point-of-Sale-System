const { randomUUID } = require("crypto");
const prisma = require("../config/prisma");

let notificationTablesReady = false;
let messageTablesReady = false;

const ensureNotificationTables = async ({ includeMessages = false } = {}) => {
  if (!notificationTablesReady) {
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

    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "UserNotification_company_user_idx" ON "UserNotification" ("companyId", "userId");`
    );
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "UserNotification_read_idx" ON "UserNotification" ("isRead");`
    );

    notificationTablesReady = true;
  }

  if (includeMessages && !messageTablesReady) {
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

    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "UserMessage_company_to_idx" ON "UserMessage" ("companyId", "toUserId");`
    );
    await prisma.$executeRawUnsafe(
      `CREATE INDEX IF NOT EXISTS "UserMessage_read_idx" ON "UserMessage" ("isRead");`
    );

    messageTablesReady = true;
  }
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

const createUserNotification = async ({
  companyId = null,
  userId = null,
  title,
  message = null,
  type = "INFO",
  link = null,
  createdById = null,
  dedupeMinutes = 0,
}) => {
  if (!title) return null;

  await ensureNotificationTables();

  const cleanTitle = String(title).trim();
  const cleanMessage = message ? String(message).trim() : null;
  const cleanType = String(type || "INFO").toUpperCase();
  const cleanLink = link || null;

  if (dedupeMinutes > 0) {
    const existing = await prisma.$queryRawUnsafe(
      `SELECT * FROM "UserNotification"
       WHERE COALESCE("companyId", '') = COALESCE($1, '')
         AND COALESCE("userId", '') = COALESCE($2, '')
         AND "title" = $3
         AND COALESCE("message", '') = COALESCE($4, '')
         AND "createdAt" >= NOW() - ($5::int * INTERVAL '1 minute')
       ORDER BY "createdAt" DESC
       LIMIT 1`,
      companyId,
      userId,
      cleanTitle,
      cleanMessage || "",
      Number(dedupeMinutes || 0)
    );

    if (existing?.[0]) return normalizeNotification(existing[0]);
  }

  const id = randomUUID();
  await prisma.$executeRawUnsafe(
    `INSERT INTO "UserNotification"
     ("id", "companyId", "userId", "title", "message", "type", "link", "createdById")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
    id,
    companyId,
    userId,
    cleanTitle,
    cleanMessage,
    cleanType,
    cleanLink,
    createdById
  );

  const rows = await prisma.$queryRawUnsafe(`SELECT * FROM "UserNotification" WHERE "id" = $1`, id);
  return rows?.[0] ? normalizeNotification(rows[0]) : null;
};

const createSystemNotification = async (req, payload = {}) => {
  if (!req?.user) return null;

  return createUserNotification({
    companyId: req.user.companyId || null,
    userId: payload.userId === undefined ? req.user.id : payload.userId,
    title: payload.title,
    message: payload.message,
    type: payload.type || "INFO",
    link: payload.link || null,
    createdById: payload.createdById === undefined ? req.user.id : payload.createdById,
    dedupeMinutes: payload.dedupeMinutes || 0,
  });
};

module.exports = {
  ensureNotificationTables,
  normalizeNotification,
  createUserNotification,
  createSystemNotification,
};
