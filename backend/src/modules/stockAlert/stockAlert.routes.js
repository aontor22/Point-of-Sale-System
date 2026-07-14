const express = require("express");

const {
  getStockAlertSettings,
  updateStockAlertSetting,
  generateStockNotifications,
} = require("./stockAlert.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("stock.view"), getStockAlertSettings);

router.post("/generate-notifications", auth, permission("stock.view"), generateStockNotifications);

router.put("/:id", auth, permission("stock.update"), updateStockAlertSetting);

module.exports = router;
