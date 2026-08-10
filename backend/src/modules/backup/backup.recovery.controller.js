"use strict";

const {
  getBackupRecoveryStatus,
  verifyStoredBackupRecord,
} = require("./backup.recovery");

const isSuperAdminUser = (user = {}) =>
  String(user.roleType || "").toUpperCase() === "SUPER_ADMIN";

const resolveCompanyScope = (req) => {
  const ownCompanyId = req.user?.companyId || "";
  const requestedCompanyId = String(req.query?.companyId || "").trim();

  if (isSuperAdminUser(req.user)) {
    return requestedCompanyId || ownCompanyId || "";
  }

  if (requestedCompanyId && requestedCompanyId !== ownCompanyId) return null;
  return ownCompanyId;
};

const getRecoveryStatus = async (req, res, next) => {
  try {
    const requestedCompanyId = String(req.query?.companyId || "").trim();
    const companyId = resolveCompanyScope(req);

    if (requestedCompanyId && !isSuperAdminUser(req.user) && requestedCompanyId !== req.user?.companyId) {
      return res.status(403).json({
        success: false,
        message: "You cannot view recovery status for another company",
      });
    }

    if (!companyId) {
      return res.status(200).json({
        success: true,
        message: "Select a company to view recovery readiness",
        data: { status: null },
      });
    }

    const status = await getBackupRecoveryStatus({ companyId });
    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      success: true,
      message: "Backup recovery readiness fetched successfully",
      data: { status },
    });
  } catch (error) {
    next(error);
  }
};

const verifyStoredBackup = async (req, res, next) => {
  try {
    const backupId = String(req.params?.backupId || "").trim();
    const requestedCompanyId = String(req.query?.companyId || "").trim();
    const superAdmin = isSuperAdminUser(req.user);

    if (requestedCompanyId && !superAdmin && requestedCompanyId !== req.user?.companyId) {
      return res.status(403).json({
        success: false,
        message: "You cannot verify another company's backup",
      });
    }

    if (!superAdmin && !req.user?.companyId) {
      return res.status(400).json({
        success: false,
        message: "A company-scoped account is required",
      });
    }

    const companyId = superAdmin
      ? requestedCompanyId || ""
      : req.user.companyId;
    const result = await verifyStoredBackupRecord({ backupId, companyId });

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({
      success: true,
      message: result.verified
        ? "Stored backup verified successfully"
        : "Stored backup verification completed with warnings",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getRecoveryStatus,
  verifyStoredBackup,
};
