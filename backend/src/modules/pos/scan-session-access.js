const { hasPermission } = require("../../middleware/permission.middleware");

// A scanner capability is bound to the creator and their authentication version.
// Null versions are old sessions and cannot be safely attributed to a current login.
const canUseScanSession = (session, user) => Boolean(
  session?.companyId && session.createdById &&
  Number.isInteger(session.creatorAuthVersion) && session.creatorAuthVersion >= 0 &&
  user && user.id === session.createdById && user.companyId === session.companyId &&
  user.authVersion === session.creatorAuthVersion && user.status === "ACTIVE" &&
  user.company?.status === true && hasPermission(user, "pos.view") && hasPermission(user, "pos.scanner.manage")
);

module.exports = { canUseScanSession };
