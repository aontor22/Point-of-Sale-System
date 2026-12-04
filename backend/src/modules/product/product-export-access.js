const { permission } = require("../../middleware/permission.middleware");
const checkExport = permission("products.export");

// Ordinary paginated reads remain available to users with their existing view grant.
// Export-mode requests require both the route's view permission and this grant.
const requireProductExport = (req, res, next) => {
  if (!Object.hasOwn(req.query || {}, "export")) return next();
  if (req.query.export !== "1") {
    return res.status(400).json({ success: false, message: "Invalid export mode" });
  }
  return checkExport(req, res, next);
};

module.exports = { requireProductExport };
