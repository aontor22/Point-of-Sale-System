const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { anyPermission } = require("../../middleware/permission.middleware");
const {
  getLedgerOptions,
  getLedgerParties,
  getPartyStatement,
  postPartySettlement,
} = require("./ledger.controller");

const { requireLedgerPartyView, requireLedgerExport, requireLedgerSettlement } = require("./ledger-access.middleware");

const router = express.Router();

router.get("/options", auth, anyPermission(["ledgers.customer.view", "ledgers.supplier.view"]), getLedgerOptions);
router.get("/parties", auth, requireLedgerPartyView, getLedgerParties);
router.get("/statement", auth, requireLedgerPartyView, requireLedgerExport, getPartyStatement);
router.post("/settlements", auth, requireLedgerPartyView, requireLedgerSettlement, postPartySettlement);

module.exports = router;
