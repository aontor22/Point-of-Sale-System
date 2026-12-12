const { randomUUID } = require("crypto");
const prisma = require("../../config/prisma");
const { hasPermission } = require("../../middleware/permission.middleware");
const { categories, master, visibleCategories, allows, canSend } = require("./notification-access");

// Notification/message tables are managed by Prisma migrations.
const ensureTables = async () => {};

const normalizeNotification = (row) => ({
  id: row.id,
  companyId: row.companyId,
  userId: row.userId,
  title: row.title,
  message: row.message,
  type: row.type,
  category: row.category,
  link: row.category === "legacy" ? null : row.link,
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

// Personal records must belong to the actor's current company (or platform scope).
// Shared notices remain immutable. Dismissal is stored separately per actor and scope.
const personalNotificationWhere = `"companyId" IS NOT DISTINCT FROM $1 AND "userId" = $2`;
const sharedNotificationWhere = `"userId" IS NULL AND ("companyId" IS NOT DISTINCT FROM $1 OR ("companyId" IS NULL AND "category" = 'announcements'))`;
const notificationVisibilityWhere = `((${personalNotificationWhere}) OR (${sharedNotificationWhere} AND NOT EXISTS (
  SELECT 1 FROM "UserNotificationDismissal" d WHERE d."notificationId" = "UserNotification"."id"
  AND d."userId" = $2 AND d."scopeKey" = COALESCE($1::text, '')
)))`;
const getCompanyAccessWhere = (companyId, params) => {
  params.push(companyId);
  return `"companyId" IS NOT DISTINCT FROM $${params.length}`;
};

// $1 = company, $2 = actor, $3 = server-computed permitted categories.
const categoryWhere = `"category" IN (SELECT jsonb_array_elements_text($3::jsonb))`;
// A reserved, server-only account-security channel survives optional notification OFF.
// Shared security and global business notices cannot bypass scope.
const ownSecurityWhere = `(${personalNotificationWhere} AND "category" = 'account-security')`;
const scopedVisibility = `((${notificationVisibilityWhere}) AND ${categoryWhere}) OR ${ownSecurityWhere}`;
const scopedPersonal = `(${personalNotificationWhere} AND ${categoryWhere})`;
const notificationParams = req => [req.user.companyId || null, req.user.id, JSON.stringify(visibleCategories(req.user,req.subscription))];
const forbidden = res => res.status(403).json({success:false,message:"Notification permission required"});
const notFound = res => res.status(404).json({success:false,message:"Notification not found"});
const boundedInt = (value, fallback, max) => Number.isSafeInteger(Number(value)) && Number(value)>0 ? Math.min(Number(value),max) : fallback;

const getNotifications = async (req,res,next) => {
  try {
    res.set("Cache-Control", "private, no-store");
    const page = boundedInt(req.query.page,1,1000000), limit = boundedInt(req.query.limit,10,100);
    const params = notificationParams(req);
    const where = String(req.query.unreadOnly).toLowerCase() === "true"
      ? `((${scopedPersonal}) OR ${ownSecurityWhere}) AND "isRead" = false` : `(${scopedVisibility})`;
    const [totals,counts,rows] = await Promise.all([
      prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS total FROM "UserNotification" WHERE ${where}`,...params),
      prisma.$queryRawUnsafe(`SELECT COUNT(*) FILTER (WHERE "userId" = $2 AND "isRead" = false)::int AS total,
        COUNT(*) FILTER (WHERE "userId" IS NULL)::int AS shared FROM "UserNotification" WHERE (${scopedVisibility})`,...params),
      prisma.$queryRawUnsafe(`SELECT * FROM "UserNotification" WHERE ${where} ORDER BY "createdAt" DESC, "id" DESC LIMIT $4 OFFSET $5`,...params,limit,(page-1)*limit),
    ]);
    return res.status(200).json({success:true,message:"Notifications fetched successfully",data:{notifications:rows.map(normalizeNotification),
      optionalEnabled:master(req.user),unreadCount:Number(counts[0]?.total||0),sharedCount:Number(counts[0]?.shared||0),
      pagination:{total:Number(totals[0]?.total||0),page,limit,totalPages:Math.max(1,Math.ceil(Number(totals[0]?.total||0)/limit))}}});
  } catch(error){next(error);}
};
const createNotification = async (req,res,next) => {
  try {
    const {title,message,type="INFO",link=null,category="general"}=req.body;
    const userId=req.body.userId ?? req.user.id;
    if(typeof title!=="string" || !title.trim() || typeof userId!=="string" || !userId || typeof category!=="string" || !Object.hasOwn(categories,category))
      return res.status(400).json({success:false,message:"Valid title, recipient and notification category required"});
    if(!canSend(req.user,category,userId,link,req.subscription)) return forbidden(res);
    const target=await prisma.user.findFirst({where:{id:userId,companyId:req.user.companyId||null,status:"ACTIVE"},include:{role:{include:{permissions:{include:{permission:true}}}},company:true}});
    if(!target || !visibleCategories(target,req.subscription).includes(category)) return notFound(res);
    const row=await prisma.userNotification.create({data:{id:randomUUID(),companyId:req.user.companyId||null,userId,title:title.trim(),message:message?String(message):null,type:String(type||"INFO").toUpperCase(),link,category,createdById:req.user.id}});
    return res.status(201).json({success:true,message:"Notification created successfully",data:{notification:normalizeNotification(row)}});
  }catch(error){next(error);}
};
const markNotificationRead = async (req,res,next) => {
  try {
    if(!allows(req.user,"read")) return forbidden(res);
    const rows=await prisma.$queryRawUnsafe(`UPDATE "UserNotification" SET "isRead"=true,"readAt"=CURRENT_TIMESTAMP,"updatedAt"=CURRENT_TIMESTAMP WHERE ${scopedPersonal} AND "id"=$4 RETURNING *`,...notificationParams(req),req.params.id);
    if(!rows[0]) return notFound(res);
    return res.status(200).json({success:true,message:"Notification marked as read",data:{notification:normalizeNotification(rows[0])}});
  }catch(error){next(error);}
};
const markAllNotificationsRead = async (req,res,next) => {
  try {
    if(!allows(req.user,"read-all")) return forbidden(res);
    await prisma.$executeRawUnsafe(`UPDATE "UserNotification" SET "isRead"=true,"readAt"=CURRENT_TIMESTAMP,"updatedAt"=CURRENT_TIMESTAMP WHERE ${scopedPersonal} AND "isRead"=false`,...notificationParams(req));
    return res.status(200).json({success:true,message:"Visible personal notifications marked as read"});
  }catch(error){next(error);}
};
const deleteNotification = async (req,res,next) => {
  try {
    const canDelete=allows(req.user,"delete"),canDismiss=allows(req.user,"dismiss");
    if(!canDelete && !canDismiss) return forbidden(res);
    const params=[...notificationParams(req),req.params.id];
    if(canDelete){
      const rows=await prisma.$queryRawUnsafe(`DELETE FROM "UserNotification" WHERE ${scopedPersonal} AND "id"=$4 RETURNING "id"`,...params);
      if(rows[0]) return res.status(200).json({success:true,message:"Notification deleted successfully"});
    }
    if(canDismiss){
      const rows=await prisma.$queryRawUnsafe(`INSERT INTO "UserNotificationDismissal" ("notificationId","userId","scopeKey") SELECT "id",$2,COALESCE($1::text,'') FROM "UserNotification" WHERE ${sharedNotificationWhere} AND ${categoryWhere} AND "id"=$4
        ON CONFLICT ("notificationId","userId","scopeKey") DO UPDATE SET "dismissedAt"="UserNotificationDismissal"."dismissedAt" RETURNING "notificationId"`,...params);
      if(rows[0]) return res.status(200).json({success:true,message:"Shared notification dismissed for you"});
    }
    return notFound(res);
  }catch(error){next(error);}
};

const messageRoleInclude = { permissions: { include: { permission: true } } };
const canReceiveMessage = (user) => user?.status === "ACTIVE" && hasPermission(user, "messages.view");
const getMessageRecipients = async (req, res, next) => {
  try {
    const { search = "", limit = 50 } = req.query;
    const safeLimit = Math.min(Math.max(Number(limit || 50), 1), 100);
    const searchValue = String(search || "").trim();

    const users = await prisma.user.findMany({
      where: {
        companyId: req.user.companyId || null,
        status: "ACTIVE",
        ...(!hasPermission(req.user, "messages.send-self") && { id: { not: req.user.id } }),
        AND: [{ OR: [
          { roleType: "SUPER_ADMIN" },
          { role: { is: { status: true, OR: [{ companyId: null }, { companyId: req.user.companyId || null }], permissions: { some: { permission: { key: "messages.view" } } } } } },
        ] }],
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
    const explicitEmail = String(toEmail || "").trim().toLowerCase();
    const toSelf = toUserId ? toUserId === req.user.id : !explicitEmail || explicitEmail === String(req.user.email).toLowerCase();
    if (!hasPermission(req.user, toSelf ? "messages.send-self" : "messages.send-others")) {
      return res.status(403).json({ success: false, message: "Message sending permission required" });
    }

    if (toUserId) {
      targetUser = await prisma.user.findFirst({
        where: { id: toUserId, companyId: req.user.companyId || null },
        include: { role: { include: messageRoleInclude } },
      });
    } else if (explicitEmail) {
      targetUser = await prisma.user.findFirst({
        where: {
          email: explicitEmail,
          companyId: req.user.companyId || null,
        },
        include: { role: { include: messageRoleInclude } },
      });
    }

    if (!targetUser && (toUserId || String(toEmail || "").trim())) {
      return res.status(404).json({ success: false, message: "Target user not found" });
    }
    if (!targetUser) targetUser = req.user;
    if (!canReceiveMessage(targetUser)) {
      return res.status(404).json({ success: false, message: "Target user not found" });
    }
    if (!hasPermission(req.user, targetUser.id === req.user.id ? "messages.send-self" : "messages.send-others")) {
      return res.status(403).json({ success: false, message: "Message sending permission required" });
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
