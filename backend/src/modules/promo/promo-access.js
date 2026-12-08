"use strict";
const requirePromoTenant = (req, res, next) => {
  if (!req.user) return res.status(401).json({ success: false, message: "Unauthorized" });
  if (typeof req.user.companyId !== "string" || !req.user.companyId.trim()) return res.status(403).json({ success: false, message: "Tenant company required for promotions" });
  return next();
};
module.exports = { requirePromoTenant };
