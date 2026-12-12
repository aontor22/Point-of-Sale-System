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

router.get("/message-recipients", auth, getMessageRecipients);
router.get("/messages", auth, getMessages);
router.post("/messages", auth, createMessage);
router.put("/messages/:id/read", auth, markMessageRead);
router.delete("/messages/:id", auth, deleteMessage);

module.exports = router;
