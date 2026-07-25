const express = require("express");
const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");
const {
  getLedgerOptions,
  getLedgerParties,
  getPartyStatement,
  postPartySettlement,
} = require("./ledger.controller");

const router = express.Router();

router.get("/options", auth, permission("finance.view"), getLedgerOptions);
router.get("/parties", auth, permission("finance.view"), getLedgerParties);
router.get("/statement", auth, permission("finance.view"), getPartyStatement);
router.post("/settlements", auth, permission("finance.create"), postPartySettlement);

module.exports = router;
