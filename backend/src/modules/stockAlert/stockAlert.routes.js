const express = require("express");

const {
  getStockAlertSettings,
  updateStockAlertSetting,
} = require("./stockAlert.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/", auth, permission("products.view"), getStockAlertSettings);

router.put(
  "/:id",
  auth,
  permission("products.update"),
  updateStockAlertSetting
);

module.exports = router;