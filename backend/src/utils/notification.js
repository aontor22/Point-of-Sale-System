const { randomUUID } = require("crypto");
const prisma = require("../config/prisma");

// Notification/message tables are managed by Prisma migrations.
const ensureNotificationTables = async () => {};

const normalizeNotification = (row) => ({
  id: row.id,
  companyId: row.companyId,
  userId: row.userId,
  title: row.title,
  message: row.message,
  type: row.type,
  category: row.category,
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
  category,
  link = null,
  createdById = null,
  dedupeMinutes = 0,
}) => {
  if (!title) return null;
  const { categories, allowedCategory } = require("../modules/topbar/notification-access");
  if (!Object.hasOwn(categories, category) && category !== "account-security") throw new Error("Trusted notification category required");
  if (category === "account-security" && (!userId || link)) throw new Error("Account security notices must be private and link-free");
  if (category !== "account-security" && link != null && !categories[category].links.includes(link)) throw new Error("Notification link not allowed for category");
  if (userId) {
    const actor = await prisma.user.findFirst({where:{id:userId,companyId,status:"ACTIVE"},include:{role:{include:{permissions:{include:{permission:true}}}}}});
    if (!actor || (category !== "account-security" && !allowedCategory(actor,category))) return null;
  }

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
         AND "category" = $6 AND "createdAt" >= NOW() - ($5::int * INTERVAL '1 minute')
       ORDER BY "createdAt" DESC
       LIMIT 1`,
      companyId,
      userId,
      cleanTitle,
      cleanMessage || "",
      Number(dedupeMinutes || 0), category
    );

    if (existing?.[0]) return normalizeNotification(existing[0]);
  }

  const id = randomUUID();
  await prisma.$executeRawUnsafe(
    `INSERT INTO "UserNotification"
     ("id", "companyId", "userId", "title", "message", "type", "link", "createdById", "category")
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
    id,
    companyId,
    userId,
    cleanTitle,
    cleanMessage,
    cleanType,
    cleanLink,
    createdById, category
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
    category: payload.category,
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
