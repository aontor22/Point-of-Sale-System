const { permission } = require("../../middleware/permission.middleware");

const requireLedgerPartyView = (req, res, next) => {
  const raw = req.method === "POST" ? req.body?.partyType : req.query?.partyType;
  const partyType = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (!["CUSTOMER", "SUPPLIER"].includes(partyType)) {
    return res.status(400).json({ success: false, message: "partyType must be CUSTOMER or SUPPLIER" });
  }
  return permission(`ledgers.${partyType.toLowerCase()}.view`)(req, res, next);
};

const requireLedgerExport = (req, res, next) => {
  if (req.query.export === undefined || req.query.export === "0") return next();
  if (req.query.export !== "1") return res.status(400).json({ success: false, message: "export must be 0 or 1" });
  // The preceding party-view guard has validated the type.
  return permission(`ledgers.${req.query.partyType.trim().toLowerCase()}.export`)(req, res, next);
};

module.exports = { requireLedgerPartyView, requireLedgerExport };
