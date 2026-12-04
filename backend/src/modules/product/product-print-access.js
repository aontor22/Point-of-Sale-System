"use strict";
const { permission } = require("../../middleware/permission.middleware");
const barcode = permission("products.print.barcode");
const qr = permission("products.print.qr");
// Old clients omit mode. Only users with both grants may use that legacy form.
function requireProductPrint(req, res, next) {
  const mode = req.query?.mode;
  if (mode === "barcode") return barcode(req, res, next);
  if (mode === "qr") return qr(req, res, next);
  if (mode === undefined) return barcode(req, res, error => error ? next(error) : qr(req, res, next));
  return res.status(400).json({ success: false, message: "Invalid print mode" });
}
module.exports = { requireProductPrint };
