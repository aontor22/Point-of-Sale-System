const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const {
  getCurrencyState,
  updateCurrencyPreference,
  updateCurrencyRates,
  resetCurrencyRates,
  convertCurrency,
} = require("./currency.controller");

const router = express.Router();

router.get("/", auth, getCurrencyState);
router.put("/preference", auth, updateCurrencyPreference);
router.put("/rates", auth, updateCurrencyRates);
router.post("/rates/reset", auth, resetCurrencyRates);
router.post("/convert", auth, convertCurrency);

module.exports = router;
