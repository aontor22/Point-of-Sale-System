const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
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
router.post("/notifications", auth, createNotification);
router.put("/notifications/read-all", auth, markAllNotificationsRead);
router.put("/notifications/:id/read", auth, markNotificationRead);
router.delete("/notifications/:id", auth, deleteNotification);

router.get("/message-recipients", auth, getMessageRecipients);
router.get("/messages", auth, getMessages);
router.post("/messages", auth, createMessage);
router.put("/messages/:id/read", auth, markMessageRead);
router.delete("/messages/:id", auth, deleteMessage);

module.exports = router;
