const express = require("express");

const router = express.Router();

router.use("/health", require("../modules/health/health.routes"));

router.use("/auth", require("../modules/auth/auth.routes"));
router.use("/dashboard", require("../modules/dashboard/dashboard.routes"));

router.use("/stores", require("../modules/store/store.routes"));
router.use("/warehouses", require("../modules/warehouse/warehouse.routes"));
router.use("/categories", require("../modules/category/category.routes"));
router.use("/sub-categories", require("../modules/subCategory/subCategory.routes"));
router.use("/brands", require("../modules/brand/brand.routes"));
router.use("/units", require("../modules/unit/unit.routes"));
router.use("/warranties", require("../modules/warranty/warranty.routes"));
router.use("/products", require("../modules/product/product.routes"));
router.use("/sales", require("../modules/sale/sale.routes"));
router.use("/purchases", require("../modules/purchase/purchase.routes"));
router.use("/pos", require("../modules/pos/pos.routes"));
router.use("/stock", require("../modules/stock/stock.routes"));
router.use("/manufacturing", require("../modules/manufacturing/manufacturing.routes"));
router.use("/stock-alert-settings", require("../modules/stockAlert/stockAlert.routes"));
router.use("/reports", require("../modules/report/report.routes"));
router.use("/customers", require("../modules/customer/customer.routes"));
router.use("/suppliers", require("../modules/supplier/supplier.routes"));
router.use("/billers", require("../modules/biller/biller.routes"));
router.use("/promo", require("../modules/promo/promo.routes"));
router.use("/finance", require("../modules/finance/finance.routes"));
router.use("/ledgers", require("../modules/ledger/ledger.routes"));
router.use("/hrm", require("../modules/hrm/hrm.routes"));
router.use("/users", require("../modules/user/user.routes"));
router.use("/roles", require("../modules/role/role.routes"));
router.use("/delete-account-requests", require("../modules/deleteAccountRequest/deleteAccountRequest.routes"));
router.use("/currency", require("../modules/currency/currency.routes"));
router.use("/settings", require("../modules/settings/settings.routes"));
router.use("/topbar", require("../modules/topbar/topbar.routes"));
router.use("/audit-logs", require("../modules/auditLog/auditLog.routes"));
router.use("/super-admin", require("../modules/superAdmin/superAdmin.routes"));
router.use("/profile", require("../modules/profile/profile.routes"));

router.use("/backup", require("../modules/backup/backup.routes"));

module.exports = router;
