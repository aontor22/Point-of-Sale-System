const express = require("express");

const {
  getSuperAdminDashboard,
  getCompanies,
  getCompanyById,
  createCompany,
  updateCompany,
  updateCompanyLifecycle,
  resetCompanyOwnerPassword,
  transferCompanyOwnership,
  deleteCompany,
  getSubscriptions,
  activateSubscription,
  renewSubscription,
  cancelSubscription,
  reconcileSubscriptions,
  getPackages,
  getPackageById,
  createPackage,
  updatePackage,
  deletePackage,
  getDomains,
  getDomainById,
  createDomain,
  updateDomain,
  deleteDomain,
  getTransactions,
  getTransactionById,
  createTransaction,
  updateTransaction,
  deleteTransaction,
  getSuperAdminReports,
  getSuperAdminCompanyReport,
  exportSuperAdminReport,
  getSystemOverview,
  getActivityLog,
  deleteActivityLog,
} = require("./superAdmin.controller");

const { auth } = require("../../middleware/auth.middleware");
const { permission } = require("../../middleware/permission.middleware");

const router = express.Router();

router.get("/dashboard", auth, permission("superadmin.view"), getSuperAdminDashboard);
router.get("/companies", auth, permission("superadmin.manage"), getCompanies);
router.get("/companies/:id", auth, permission("superadmin.manage"), getCompanyById);
router.post("/companies", auth, permission("superadmin.manage"), createCompany);
router.put("/companies/:id", auth, permission("superadmin.manage"), updateCompany);
router.patch("/companies/:id/lifecycle", auth, permission("superadmin.manage"), updateCompanyLifecycle);
router.post("/companies/:id/owner/reset-password", auth, permission("superadmin.manage"), resetCompanyOwnerPassword);
router.put("/companies/:id/owner", auth, permission("superadmin.manage"), transferCompanyOwnership);
router.delete("/companies/:id", auth, permission("superadmin.manage"), deleteCompany);
router.get("/subscriptions", auth, permission("superadmin.manage"), getSubscriptions);
router.post("/subscriptions/reconcile", auth, permission("superadmin.manage"), reconcileSubscriptions);
router.post("/subscriptions/:id/activate", auth, permission("superadmin.manage"), activateSubscription);
router.post("/subscriptions/:id/renew", auth, permission("superadmin.manage"), renewSubscription);
router.patch("/subscriptions/:id/cancel", auth, permission("superadmin.manage"), cancelSubscription);
router.get("/overview", auth, permission("superadmin.view"), getSystemOverview);
router.get("/activity-log", auth, permission("superadmin.view"), getActivityLog);
router.delete("/activity-log/:id", auth, permission("superadmin.manage"), deleteActivityLog);

router.get("/packages", auth, permission("superadmin.manage"), getPackages);
router.get("/packages/:id", auth, permission("superadmin.manage"), getPackageById);
router.post("/packages", auth, permission("superadmin.manage"), createPackage);
router.put("/packages/:id", auth, permission("superadmin.manage"), updatePackage);
router.delete("/packages/:id", auth, permission("superadmin.manage"), deletePackage);

router.get("/domains", auth, permission("superadmin.manage"), getDomains);
router.get("/domains/:id", auth, permission("superadmin.manage"), getDomainById);
router.post("/domains", auth, permission("superadmin.manage"), createDomain);
router.put("/domains/:id", auth, permission("superadmin.manage"), updateDomain);
router.delete("/domains/:id", auth, permission("superadmin.manage"), deleteDomain);

router.get("/transactions", auth, permission("superadmin.manage"), getTransactions);
router.get("/transactions/:id", auth, permission("superadmin.manage"), getTransactionById);
router.get("/reports", auth, permission("superadmin.view"), getSuperAdminReports);
router.get("/reports/export", auth, permission("superadmin.view"), exportSuperAdminReport);
router.get("/reports/companies/:id", auth, permission("superadmin.view"), getSuperAdminCompanyReport);
router.post("/transactions", auth, permission("superadmin.manage"), createTransaction);
router.put("/transactions/:id", auth, permission("superadmin.manage"), updateTransaction);
router.delete("/transactions/:id", auth, permission("superadmin.manage"), deleteTransaction);

module.exports = router;
