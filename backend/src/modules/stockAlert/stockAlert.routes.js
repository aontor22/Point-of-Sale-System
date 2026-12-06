const express = require("express");

const {
  getStockAlertSettings,
  getStockAlertOptions,
  updateStockAlertSetting,
  generateStockNotifications,
} = require("./stockAlert.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/options", auth, permission("stock.alerts.view"), getStockAlertOptions);
router.get("/", auth, permission("stock.alerts.view"), getStockAlertSettings);

router.post("/generate-notifications", auth, permission("stock.alerts.generate"), generateStockNotifications);

router.put("/:id", auth, permission("stock.alerts.update"), updateStockAlertSetting);

module.exports = router;
