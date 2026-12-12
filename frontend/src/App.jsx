import React, { useEffect, useState } from "react";
import {
  Routes,
  Route,
  useLocation,
  useParams,
  useNavigate,
  Navigate,
  Outlet,
} from "react-router-dom";

import Header from "./components/ui/header";
import Sidebar from "./components/view/SidebarView";

import ProtectedRoute from "@/routes/ProtectedRoute";
import PublicOnlyRoute from "@/routes/PublicOnlyRoute";
import PermissionRoute from "@/routes/PermissionRoute";
import { getStoredUser, AUDIT_HISTORY_VIEW_PERMISSIONS, FINANCE_OPERATION_VIEWS, FINANCE_ACCOUNTING_VIEWS } from "@/utils/permissions";
import { getSettingsPageConfig } from "./pages/settings/settingsConfigs";
import { isScopedSettingsSection, settingsSectionPermission } from "@/utils/financialSettingsAccess";

import { CartProvider } from "@/context/CartContext1";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { LanguageProvider } from "@/context/LanguageContext";

import { logoutUser } from "@/services/authService";
import { getRuntimeSettingsPage } from "@/services/settingsService";
import {
  mergeRuntimeSettings,
  toSettingBoolean,
  toSettingNumber,
} from "@/utils/runtimeSettings";
import { setLocaleSettings } from "@/utils/dateTime";

import { Toaster } from "sonner";
import AppErrorBoundary from "@/components/common/AppErrorBoundary";
import SubscriptionBanner from "@/components/common/SubscriptionBanner";

const lazyPage = (loader) => React.lazy(loader);

const Dashboard = lazyPage(() => import("./pages/Dashboard"));
const SaleDashboard = lazyPage(() => import("./pages/SaleDashboard"));
const Dashboard2 = lazyPage(() => import("./pages/Dashboard-2"));
const DashBoard = lazyPage(() => import("./pages/superadmin/DashBoard"));
const Companies = lazyPage(() => import("./pages/superadmin/Companies"));
const Subscriptions = lazyPage(() => import("./pages/superadmin/Subscriptions"));
const Packages = lazyPage(() => import("./pages/superadmin/Packages"));
const Domain = lazyPage(() => import("./pages/superadmin/Domain"));
const PurchaseTransactions = lazyPage(() => import("./pages/superadmin/PurchaseTransactions"));
const SystemOverview = lazyPage(() => import("./pages/superadmin/SystemOverview"));
const ActivityLog = lazyPage(() => import("./pages/superadmin/ActivityLog"));
const SuperAdminReports = lazyPage(() => import("./pages/superadmin/Reports"));
const LandingPage = lazyPage(() => import("./pages/LandingPage"));
const LegalPage = lazyPage(() => import("./pages/LegalPage"));
const Product = lazyPage(() => import("./pages/inventory/Product"));
const CreateProduct = lazyPage(() => import("./pages/inventory/CreateProduct"));
const ExpiredProducts = lazyPage(() => import("./pages/inventory/ExpiredProducts"));
const LowStocks = lazyPage(() => import("./pages/inventory/LowStocks"));
const Category = lazyPage(() => import("./pages/inventory/Category"));
const SubCategory = lazyPage(() => import("./pages/inventory/SubCategory"));
const Brand = lazyPage(() => import("./pages/inventory/Brand"));
const Units = lazyPage(() => import("./pages/inventory/Units"));
const Warranties = lazyPage(() => import("./pages/inventory/Warranties"));
const PrintBarcode = lazyPage(() => import("./pages/inventory/PrintBarcode"));
const PrintQR = lazyPage(() => import("./pages/inventory/PrintQR"));
const BulkUpload = lazyPage(() => import("./pages/inventory/BulkUpload"));
const ManageStock = lazyPage(() => import("./pages/stock/ManageStock"));
const StockBatches = lazyPage(() => import("./pages/stock/StockBatches"));
const StockAdjustment = lazyPage(() => import("./pages/stock/StockAdjustment"));
const StockTransfer = lazyPage(() => import("./pages/stock/StockTransfer"));
const StockAlertSetting = lazyPage(() => import("./pages/stock/StockAlertSetting"));
const StockValuationReport = lazyPage(() => import("./pages/stock/StockValuationReport"));
const PhysicalStockCount = lazyPage(() => import("./pages/stock/PhysicalStockCount"));
const SaleReports = lazyPage(() => import("./pages/reports/SaleReports"));
const PurchaseReports = lazyPage(() => import("./pages/reports/PurchaseReports"));
const InventoryReports = lazyPage(() => import("./pages/reports/InventoryReports"));
const InvoiceReports = lazyPage(() => import("./pages/reports/InvoiceReports"));
const SupplierReports = lazyPage(() => import("./pages/reports/SupplierReports"));
const CustomerReports = lazyPage(() => import("./pages/reports/CustomerReports"));
const ProductReports = lazyPage(() => import("./pages/reports/ProductReports"));
const ExpenseReports = lazyPage(() => import("./pages/reports/ExpenseReports"));
const IncomeReports = lazyPage(() => import("./pages/reports/IncomeReports"));
const TaxReports = lazyPage(() => import("./pages/reports/TaxReports"));
const ProfitLossReports = lazyPage(() => import("./pages/reports/ProfitLossReports"));
const AnnualReports = lazyPage(() => import("./pages/reports/AnnualReports"));
const Customer = lazyPage(() => import("./pages/people/Customer"));
const Billers = lazyPage(() => import("./pages/people/Billers"));
const Suppliers = lazyPage(() => import("./pages/people/Supplier"));
const Stores = lazyPage(() => import("./pages/people/Store"));
const WareHouses = lazyPage(() => import("./pages/people/WareHouse"));
const Expense = lazyPage(() => import("./pages/finance&accounts/Expense"));
const Income = lazyPage(() => import("./pages/finance&accounts/Income"));
const BankAccounts = lazyPage(() => import("./pages/finance&accounts/BankAccounts"));
const MoneyTransfer = lazyPage(() => import("./pages/finance&accounts/MoneyTransfer"));
const BalanceSheet = lazyPage(() => import("./pages/finance&accounts/BalanceSheet"));
const TrialBalance = lazyPage(() => import("./pages/finance&accounts/TrialBalance"));
const CashFlow = lazyPage(() => import("./pages/finance&accounts/CashFlow"));
const AccountStatement = lazyPage(() => import("./pages/finance&accounts/AccountStatement"));
const PartyLedger = lazyPage(() => import("./pages/finance&accounts/PartyLedger"));
const FinanceOperations = lazyPage(() => import("./pages/finance&accounts/FinanceOperations"));
const AccountingSetup = lazyPage(() => import("./pages/finance&accounts/AccountingSetup"));
const Employee = lazyPage(() => import("./pages/hrm/Employee"));
const Attendance = lazyPage(() => import("./pages/hrm/Attendance"));
const MyAttendance = lazyPage(() => import("./pages/hrm/MyAttendance"));
const AddEmployee = lazyPage(() => import("./pages/hrm/AddEmployee"));
const Departments = lazyPage(() => import("./pages/hrm/Departments"));
const Designation = lazyPage(() => import("./pages/hrm/Designation"));
const Shifts = lazyPage(() => import("./pages/hrm/Shifts"));
const Leaves = lazyPage(() => import("./pages/hrm/Leaves"));
const Holidays = lazyPage(() => import("./pages/hrm/Holidays"));
const Payroll = lazyPage(() => import("./pages/hrm/Payroll"));
const Users = lazyPage(() => import("./pages/userManagement/Users"));
const RolesPermission = lazyPage(() => import("./pages/userManagement/RolesPermission"));
const DeleteAccountRequest = lazyPage(() => import("./pages/userManagement/DeleteAccountRequest"));
const SettingsPage = lazyPage(() => import("./pages/settings/SettingsPage"));
const AuditLog = lazyPage(() => import("./pages/settings/AuditLog"));
const Purchase = lazyPage(() => import("./pages/purchase/Purchases"));
const PurchaseReturn = lazyPage(() => import("./pages/purchase/PurchasesReturn"));
const PurchaseOrder = lazyPage(() => import("./pages/purchase/PurchasesOrder"));
const LandedCostAllocation = lazyPage(() => import("./pages/purchase/LandedCostAllocation"));
const Manufacturing = lazyPage(() => import("./pages/manufacturing/Manufacturing"));
const Coupons = lazyPage(() => import("./pages/promo/Coupons"));
const GiftCard = lazyPage(() => import("./pages/promo/GiftCard"));
const Discount = lazyPage(() => import("./pages/promo/Discount"));
const OnlineOrders = lazyPage(() => import("./pages/sales/OnlineOrders"));
const POSOrders = lazyPage(() => import("./pages/sales/POSOrders"));
const Invoice = lazyPage(() => import("./pages/sales/Invoice"));
const SalesReturn = lazyPage(() => import("./pages/sales/SalesReturn"));
const Quotation = lazyPage(() => import("./pages/sales/Quotation"));
const SplitHoldBill = lazyPage(() => import("./pages/sales/SplitHoldBill"));
const ReturnExchange = lazyPage(() => import("./pages/sales/ReturnExchange"));
const MultiPaymentSupport = lazyPage(() => import("./pages/sales/MultiPaymentSupport"));
const POS1 = lazyPage(() => import("./pages/sales/POS1"));
const POS2 = lazyPage(() => import("./pages/sales/POS2"));
const POS3 = lazyPage(() => import("./pages/sales/POS3"));
const RemoteScanner = lazyPage(() => import("./pages/sales/RemoteScanner"));
const UserLogin = lazyPage(() => import("./pages/UserLogin"));
const SubscriptionRequired = lazyPage(() => import("./pages/SubscriptionRequired"));
const ComingSoon = lazyPage(() => import("./pages/ComingSoon"));
const MaintenancePage = lazyPage(() => import("./pages/Maintenance"));
const Messages = lazyPage(() => import("./pages/topbar/Messages"));
const Notifications = lazyPage(() => import("./pages/topbar/Notifications"));
const Profile = lazyPage(() => import("./pages/profile/Profile"));

function RouteLoading() {
  return (
    <div className="flex min-h-60 w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-sm text-slate-500 dark:text-slate-300">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-slate-300 border-t-blue-600 dark:border-slate-700 dark:border-t-blue-400" />
        <span>Loading page...</span>
      </div>
    </div>
  );
}

function SimpleLayout() {
  return (
    <div className="h-screen bg-[#FBFBFB] dark:bg-slate-900 flex items-center justify-center">
      <Outlet />
    </div>
  );
}

function LogoutHandler() {
  const [complete, setComplete] = useState(false);

  useEffect(() => {
    let mounted = true;

    logoutUser()
      .catch(() => undefined)
      .finally(() => {
        if (mounted) setComplete(true);
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (!complete) return <RouteLoading />;

  return <Navigate to="/login" replace />;
}

function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [appSettings, setAppSettings] = useState({
    basic: {
      appName: "Zensoft POS",
      sessionTimeout: 60,
      autoRefreshDashboard: true,
    },
    appearance: {
      defaultTheme: "Light",
      sidebarMode: "Expanded",
      compactTable: false,
      showAnimations: true,
    },
  });
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    let mounted = true;

    const loadAppSettings = async () => {
      try {
        const [basicResult, appearanceResult, localizationResult] =
          await Promise.allSettled([
            getRuntimeSettingsPage("app", "basic"),
            getRuntimeSettingsPage("app", "appearance"),
            getRuntimeSettingsPage("general", "localization"),
          ]);

        if (!mounted) return;
        const basicResponse = basicResult.status === "fulfilled" ? basicResult.value : null;
        const appearanceResponse = appearanceResult.status === "fulfilled" ? appearanceResult.value : null;
        const localizationResponse = localizationResult.status === "fulfilled" ? localizationResult.value : null;

        if (!basicResponse && !appearanceResponse && !localizationResponse) return;
        const basicValues = mergeRuntimeSettings(
          basicResponse?.settings || {},
          {
            appName: "Zensoft POS",
            defaultLanding: "Dashboard",
            sessionTimeout: 60,
            autoRefreshDashboard: true,
          }
        );
        const appearanceValues = mergeRuntimeSettings(
          appearanceResponse?.settings || {},
          {
            defaultTheme: "Light",
            sidebarMode: "Expanded",
            compactTable: false,
            showAnimations: true,
          }
        );
        const basic = {
          appName: String(basicValues.appName || "Zensoft POS"),
          defaultLanding: basicValues.defaultLanding || "Dashboard",
          sessionTimeout: toSettingNumber(
            basicValues.sessionTimeout,
            60,
            1,
            1440
          ),
          autoRefreshDashboard: toSettingBoolean(
            basicValues.autoRefreshDashboard,
            true
          ),
        };
        const appearance = {
          defaultTheme: appearanceValues.defaultTheme || "Light",
          sidebarMode: appearanceValues.sidebarMode || "Expanded",
          compactTable: toSettingBoolean(
            appearanceValues.compactTable,
            false
          ),
          showAnimations: toSettingBoolean(
            appearanceValues.showAnimations,
            true
          ),
        };
        const nextSettings = { basic, appearance };

        setAppSettings(nextSettings);
        setSidebarCollapsed(appearance.sidebarMode === "Collapsed");
        setLocaleSettings(localizationResponse?.settings || {});

        document.title = basic.appName;
        document.documentElement.classList.toggle(
          "app-compact-tables",
          appearance.compactTable
        );
        document.documentElement.classList.toggle(
          "app-no-animations",
          !appearance.showAnimations
        );

        const configuredTheme = String(appearance.defaultTheme).toLowerCase();
        document.documentElement.dataset.defaultTheme = configuredTheme;
        if (!window.localStorage.getItem("theme")) {
          const dark =
            configuredTheme === "dark" ||
            (configuredTheme === "system" &&
              window.matchMedia?.("(prefers-color-scheme: dark)").matches);
          document.documentElement.classList.toggle("dark", Boolean(dark));
        }

        window.__zensoftAppSettings = nextSettings;
        window.dispatchEvent(
          new CustomEvent("zensoft:app-settings", {
            detail: nextSettings,
          })
        );
      } catch (error) {
        console.error("Failed to load app runtime settings", error);
      }
    };

    loadAppSettings();
    window.addEventListener("zensoft:settings-refresh", loadAppSettings);

    return () => {
      mounted = false;
      window.removeEventListener("zensoft:settings-refresh", loadAppSettings);
    };
  }, []);

  useEffect(() => {
    let idleTimer;
    let loggingOut = false;
    const timeoutMs =
      Number(appSettings.basic.sessionTimeout || 60) * 60 * 1000;

    const expireSession = async () => {
      if (loggingOut) return;
      loggingOut = true;
      try {
        await logoutUser();
      } finally {
        navigate("/login", {
          replace: true,
          state: { message: "Your session expired due to inactivity." },
        });
      }
    };

    const resetIdleTimer = () => {
      window.clearTimeout(idleTimer);
      idleTimer = window.setTimeout(expireSession, timeoutMs);
    };

    const activityEvents = [
      "pointerdown",
      "keydown",
      "touchstart",
      "scroll",
    ];
    activityEvents.forEach((eventName) =>
      window.addEventListener(eventName, resetIdleTimer, { passive: true })
    );
    resetIdleTimer();

    return () => {
      window.clearTimeout(idleTimer);
      activityEvents.forEach((eventName) =>
        window.removeEventListener(eventName, resetIdleTimer)
      );
    };
  }, [appSettings.basic.sessionTimeout, navigate]);

  const POS_LAYOUT_PATHS = [
    "/sales/pos/pos-1",
    "/sales/pos/pos-2",
    "/sales/pos/pos-3",
  ];

  const isPosPage = POS_LAYOUT_PATHS.some((p) =>
    location.pathname.startsWith(p)
  );

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [location.pathname]);

  const handleSidebarToggle = () => {
    if (window.matchMedia("(max-width: 767px)").matches) {
      setMobileSidebarOpen((open) => !open);
      return;
    }
    setSidebarCollapsed((collapsed) => !collapsed);
  };

  return (
    <div className="h-screen w-full min-w-0 bg-[#FBFBFB] dark:bg-slate-900/80 dark:from-slate-900 dark:via-slate-800 transition-all duration-500">
      <div className="flex h-full w-full min-w-0 overflow-hidden">
        {!isPosPage && (
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggle={handleSidebarToggle}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
        )}

        <div className="flex min-h-0 min-w-0 max-w-full flex-1 flex-col">
          <Header
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={handleSidebarToggle}
          />

          {!isPosPage && <SubscriptionBanner />}

          <main data-testid="app-main-content" className="relative z-0 min-h-0 min-w-0 w-full max-w-full flex-1 overflow-y-auto no-scrollbar">
            <div className="w-full min-w-0 max-w-full p-3 sm:p-4 lg:p-6">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

function ScopedSettingsPage() {
  const { section, page } = useParams();
  const normalizedSection = String(section || "general").toLowerCase();
  const config = getSettingsPageConfig(normalizedSection, page);
  // Resolve fallback pages before authorization; never render a different scope under the old grant.
  if (config.section.key !== normalizedSection || (page && config.page.key !== page)) {
    return <Navigate to={`/settings/${config.section.key}/${config.page.key}`} replace />;
  }
  const scoped = isScopedSettingsSection(normalizedSection, config.page.key);
  const user = getStoredUser();
  const identity = JSON.stringify([user?.companyId, user?.id, user?.authVersion, normalizedSection, page]);
  return <PermissionRoute permission={settingsSectionPermission(normalizedSection, "view", config.page.key)}>
    <SettingsPage key={scoped ? identity : "legacy-settings"} />
  </PermissionRoute>;
}

function AuditHistoryPage() {
  const user = getStoredUser();
  const identity = JSON.stringify([user?.companyId, user?.id, user?.authVersion]);
  return <PermissionRoute permission={AUDIT_HISTORY_VIEW_PERMISSIONS}>
    <AuditLog key={identity} />
  </PermissionRoute>;
}

const withPermission = (permission, element) => (
  <PermissionRoute permission={permission}>{element}</PermissionRoute>
);

function App() {
  return (
    <AppErrorBoundary>
      <CurrencyProvider>
      <LanguageProvider>
        <CartProvider>
          <React.Suspense fallback={<RouteLoading />}>
          <Routes>
        {/* Public landing page */}
        <Route path="/" element={<LandingPage />} />
        <Route path="/privacy-policy" element={<LegalPage kind="privacy" />} />
        <Route path="/terms-of-service" element={<LegalPage kind="terms" />} />

        {/* Logout */}
        <Route path="/logout" element={<LogoutHandler />} />

        {/* Public only login page */}
        <Route element={<PublicOnlyRoute />}>
          <Route element={<SimpleLayout />}>
            <Route path="/login" element={<UserLogin />} />
          </Route>
        </Route>

        <Route path="/pos/remote-scanner/:sessionId" element={<RemoteScanner />} />

        {/* Public simple pages */}
        <Route element={<SimpleLayout />}>
          <Route path="/coming-soon" element={<ComingSoon />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
          <Route path="/subscription-required" element={<SubscriptionRequired />} />
        </Route>

        {/* Protected dashboard/app pages */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard/admin" element={withPermission("dashboard.view", <Dashboard />)} />
            <Route path="/dashboard/admin2" element={withPermission("superadmin.view", <Dashboard2 />)} />
            <Route path="/dashboard/sales" element={withPermission("dashboard.view", <SaleDashboard />)} />

            <Route path="/messages" element={withPermission("messages.view", <Messages />)} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/hrm/my-attendance" element={<MyAttendance />} />

            <Route path="/super-admin/dashboard" element={withPermission("superadmin.view", <DashBoard />)} />
            <Route path="/super-admin/companies" element={withPermission("superadmin.manage", <Companies />)} />
            <Route path="/super-admin/subscriptions" element={withPermission("superadmin.manage", <Subscriptions />)} />
            <Route path="/super-admin/packages" element={withPermission("superadmin.manage", <Packages />)} />
            <Route path="/super-admin/domain" element={withPermission("superadmin.manage", <Domain />)} />
            <Route path="/super-admin/transactions" element={withPermission("superadmin.manage", <PurchaseTransactions />)} />
            <Route path="/super-admin/overview" element={withPermission("superadmin.view", <SystemOverview />)} />
            <Route path="/super-admin/activity-log" element={withPermission("superadmin.view", <ActivityLog />)} />
            <Route path="/super-admin/reports" element={withPermission("superadmin.view", <SuperAdminReports />)} />

            <Route path="/products" element={withPermission("products.view", <Product />)} />
            <Route path="/products/new" element={withPermission("products.create", <CreateProduct />)} />
            <Route path="/products/expired" element={withPermission("products.expired.view", <ExpiredProducts />)} />
            <Route path="/products/low-stock" element={withPermission("products.low-stock.view", <LowStocks />)} />
            <Route path="/categories" element={withPermission("categories.view", <Category />)} />
            <Route path="/sub-categories" element={withPermission("subCategories.view", <SubCategory />)} />
            <Route path="/brands" element={withPermission("brands.view", <Brand />)} />
            <Route path="/units" element={withPermission("units.view", <Units />)} />
            <Route path="/warranties" element={withPermission("warranties.view", <Warranties />)} />
            <Route path="/print/barcode" element={withPermission("products.print.barcode", <PrintBarcode />)} />
            <Route path="/print/qr" element={withPermission("products.print.qr", <PrintQR />)} />
            <Route path="/bulk-upload" element={withPermission("products.import", <BulkUpload />)} />

            <Route path="/stock/manage" element={withPermission("stock.manage.view", <ManageStock />)} />
            <Route path="/stock/batches" element={withPermission("stock.batches.view", <StockBatches />)} />
            <Route path="/stock/adjustment" element={withPermission("stock.adjustments.view", <StockAdjustment />)} />
            <Route path="/stock/transfer" element={withPermission("stock.transfers.view", <StockTransfer />)} />
            <Route path="/stock/alert-settings" element={withPermission("stock.alerts.view", <StockAlertSetting />)} />
            <Route path="/stock/physical-count" element={withPermission("stock.count.view", <PhysicalStockCount />)} />
            <Route path="/reports/stock-valuation" element={withPermission("stock.valuation.view", <StockValuationReport />)} />

            <Route path="/reports/sales-report" element={withPermission("reports.sales.view", <SaleReports />)} />
            <Route path="/reports/purchases-report" element={withPermission("reports.purchases.view", <PurchaseReports />)} />
            <Route
              path="/reports/inventory-report"
              element={withPermission("reports.inventory.view", <InventoryReports />)}
            />
            <Route
              path="/reports/invoice-report"
              element={withPermission("reports.invoices.view", <InvoiceReports />)}
            />
            <Route
              path="/reports/supplier-report"
              element={withPermission("reports.suppliers.view", <SupplierReports />)}
            />
            <Route
              path="/reports/customer-report"
              element={withPermission("reports.customers.view", <CustomerReports />)}
            />
            <Route
              path="/reports/product-report"
              element={withPermission("reports.products.view", <ProductReports />)}
            />
            <Route
              path="/reports/expense-report"
              element={withPermission("reports.expenses.view", <ExpenseReports />)}
            />
            <Route
              path="/reports/income-report"
              element={withPermission("reports.incomes.view", <IncomeReports />)}
            />
            <Route
              path="/reports/tax-report"
              element={withPermission("reports.taxes.view", <TaxReports />)}
            />
            <Route
              path="/reports/profit-&-loss"
              element={withPermission("reports.profit-loss.view", <ProfitLossReports />)}
            />
            <Route
              path="/reports/annual-report"
              element={withPermission("reports.annual.view", <AnnualReports />)}
            />

            <Route path="/peoples/customers" element={withPermission("customers.view", <Customer />)} />
            <Route path="/peoples/billers" element={withPermission("billers.view", <Billers />)} />
            <Route path="/peoples/suppliers" element={withPermission("suppliers.view", <Suppliers />)} />
            <Route path="/peoples/stores" element={withPermission("stores.view", <Stores />)} />
            <Route path="/peoples/warehouses" element={withPermission("warehouses.view", <WareHouses />)} />

            <Route path="/finance/expenses" element={withPermission("finance.expenses.view", <Expense />)} />
            <Route path="/finance/income" element={withPermission("finance.income.view", <Income />)} />
            <Route path="/finance/bank-accounts" element={withPermission("finance.bank.view", <BankAccounts />)} />
            <Route path="/finance/money-transfer" element={withPermission("finance.transfer.view", <MoneyTransfer />)} />
            <Route path="/finance/balance-sheet" element={withPermission("finance.balance-sheet.view", <BalanceSheet />)} />
            <Route path="/finance/trial-balance" element={withPermission("finance.trial-balance.view", <TrialBalance />)} />
            <Route path="/finance/cash-flow" element={withPermission("finance.cash-flow.view", <CashFlow />)} />
            <Route path="/finance/account-statement" element={withPermission("finance.account-statement.view", <AccountStatement />)} />
            <Route path="/finance/party-ledger" element={withPermission(["ledgers.customer.view", "ledgers.supplier.view"], <PartyLedger />)} />
            <Route path="/finance/operations" element={withPermission(FINANCE_OPERATION_VIEWS, <FinanceOperations />)} />
            <Route path="/finance/accounting" element={withPermission(FINANCE_ACCOUNTING_VIEWS, <AccountingSetup />)} />

            <Route path="/hrm/employees" element={withPermission("hrm.employees.view", <Employee />)} />
            <Route path="/hrm/attendance" element={withPermission("hrm.attendance.view", <Attendance />)} />
            <Route path="/hrm/employees/add" element={withPermission("hrm.employees.create", <AddEmployee />)} />
            <Route path="/hrm/departments" element={withPermission("hrm.departments.view", <Departments />)} />
            <Route path="/hrm/designation" element={withPermission("hrm.designations.view", <Designation />)} />
            <Route path="/hrm/shifts" element={withPermission("hrm.shifts.view", <Shifts />)} />
            <Route path="/hrm/leaves" element={withPermission("hrm.leaves.view", <Leaves />)} />
            <Route path="/hrm/holidays" element={withPermission("hrm.holidays.view", <Holidays />)} />
            <Route path="/hrm/payroll" element={withPermission("hrm.payroll.view", <Payroll />)} />

            <Route path="/user/users" element={withPermission("users.view", <Users />)} />
            <Route path="/user/roles-permission" element={withPermission("roles.view", <RolesPermission />)} />
            <Route path="/user/delete-account-request" element={withPermission("users.deletion-requests.view", <DeleteAccountRequest />)} />

            <Route path="/purchases/purchases" element={withPermission("purchases.view", <Purchase />)} />
            <Route
              path="/purchases/purchases-return"
              element={withPermission("purchases.returns.view", <PurchaseReturn />)}
            />
            <Route
              path="/purchases/purchases-order"
              element={withPermission("purchases.orders.view", <PurchaseOrder />)}
            />
            <Route
              path="/purchases/landed-costs"
              element={withPermission("purchases.landed-cost.view", <LandedCostAllocation />)}
            />
            <Route
              path="/manufacturing"
              element={withPermission(["manufacturing.bom.view", "manufacturing.order.view"], <Manufacturing />)}
            />

            <Route path="/promo/coupons" element={withPermission("promo.coupons.view", <Coupons />)} />
            <Route path="/promo/gift-card" element={withPermission("promo.gift-cards.view", <GiftCard />)} />
            <Route path="/promo/discount" element={withPermission("promo.discounts.view", <Discount />)} />

            <Route path="/sales/sales/online-orders" element={withPermission("sales.view", <OnlineOrders />)} />
            <Route path="/sales/sales/pos-orders" element={withPermission("sales.view", <POSOrders />)} />
            <Route path="/sales/invoice" element={withPermission("sales.view", <Invoice />)} />
            <Route path="/sales/sales-return" element={withPermission("sales.view", <SalesReturn />)} />
            <Route path="/sales/quotation" element={withPermission("sales.view", <Quotation />)} />
            <Route path="/sales/pos/split-hold-bill" element={withPermission("sales.view", <SplitHoldBill />)} />
            <Route path="/sales/pos/return-exchange" element={withPermission("sales.view", <ReturnExchange />)} />
            <Route path="/sales/pos/multi-payment-support" element={withPermission("sales.view", <MultiPaymentSupport />)} />
            <Route path="/sales/pos/pos-1" element={withPermission("pos.view", <POS1 />)} />
            <Route path="/sales/pos/pos-2" element={withPermission("pos.view", <POS2 />)} />
            <Route path="/sales/pos/pos-3" element={withPermission("pos.view", <POS3 />)} />

            <Route path="/settings/system/audit-history" element={<AuditHistoryPage />} />
            <Route path="/settings/:section" element={<ScopedSettingsPage />} />
            <Route path="/settings/:section/:page" element={<ScopedSettingsPage />} />

            <Route
              path="*"
              element={<Navigate to="/dashboard/admin" replace />}
            />
          </Route>
        </Route>

        {/* Final fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
        </React.Suspense>

      <Toaster
        position="top-right"
        duration={2500}
        toastOptions={{
            unstyled: true,
        }}
        containerStyle={{
            zIndex: 999999,
        }}
    />

        </CartProvider>
      </LanguageProvider>
      </CurrencyProvider>
    </AppErrorBoundary>
  );
}

export default App;
