const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const {
  getCurrencyState,
  updateCurrencyPreference,
  convertCurrency,
} = require("./currency.controller");

const router = express.Router();

router.get("/", auth, getCurrencyState);
router.put("/preference", auth, updateCurrencyPreference);
router.post("/convert", auth, convertCurrency);

module.exports = router;
