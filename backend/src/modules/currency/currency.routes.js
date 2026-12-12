const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getCurrencyState,
  updateCurrencyPreference,
  updateCurrencyRates,
  resetCurrencyRates,
  convertCurrency,
} = require("./currency.controller");

const router = express.Router();

router.get("/", auth, getCurrencyState);
router.put("/preference", auth, permission("settings.financial.update"), updateCurrencyPreference);
router.put("/rates", auth, permission("settings.financial.update"), updateCurrencyRates);
router.post("/rates/reset", auth, permission("settings.financial.update"), resetCurrencyRates);
router.post("/convert", auth, convertCurrency);

module.exports = router;
