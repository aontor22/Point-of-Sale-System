const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission, anyPermission } = require("../../middleware/permission.middleware");
const {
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
} = require("./topbar.controller");

const router = express.Router();

router.get("/notifications", auth, getNotifications);
router.post("/notifications", auth, permission("notifications.view"), anyPermission(["notifications.send-self", "notifications.send-others"]), createNotification);
router.put("/notifications/read-all", auth, permission("notifications.view"), permission("notifications.read-all"), markAllNotificationsRead);
router.put("/notifications/:id/read", auth, permission("notifications.view"), permission("notifications.read"), markNotificationRead);
router.delete("/notifications/:id", auth, permission("notifications.view"), anyPermission(["notifications.delete", "notifications.dismiss"]), deleteNotification);

router.get("/message-recipients", auth, permission("messages.view"), permission("messages.send-others"), getMessageRecipients);
router.get("/messages", auth, permission("messages.view"), getMessages);
router.post("/messages", auth, permission("messages.view"), anyPermission(["messages.send-self", "messages.send-others"]), createMessage);
router.put("/messages/:id/read", auth, permission("messages.view"), permission("messages.read"), markMessageRead);
router.delete("/messages/:id", auth, permission("messages.view"), permission("messages.delete"), deleteMessage);

module.exports = router;
