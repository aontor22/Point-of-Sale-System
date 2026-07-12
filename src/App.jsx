import React, { useEffect, useState } from "react";
import {
  Routes,
  Route,
  useLocation,
  Navigate,
  Outlet,
} from "react-router-dom";

import Header from "./components/ui/header";
import Sidebar from "./components/view/SidebarView";

import Dashboard from "./pages/Dashboard";
import SaleDashboard from "./pages/SaleDashboard";
import Dashboard2 from "./pages/Dashboard-2";

import DashBoard from "./pages/superadmin/DashBoard";
import Companies from "./pages/superadmin/Companies";
import Subscriptions from "./pages/superadmin/Subscriptions";
import Packages from "./pages/superadmin/Packages";
import Domain from "./pages/superadmin/Domain";
import PurchaseTransactions from "./pages/superadmin/PurchaseTransactions";
import SystemOverview from "./pages/superadmin/SystemOverview";
import ActivityLog from "./pages/superadmin/ActivityLog";

import ProtectedRoute from "@/routes/ProtectedRoute";
import PublicOnlyRoute from "@/routes/PublicOnlyRoute";
import PermissionRoute from "@/routes/PermissionRoute";

import LandingPage from "./pages/LandingPage";

import Product from "./pages/inventory/Product";
import CreateProduct from "./pages/inventory/CreateProduct";
import ExpiredProducts from "./pages/inventory/ExpiredProducts";
import LowStocks from "./pages/inventory/LowStocks";
import Category from "./pages/inventory/Category";
import SubCategory from "./pages/inventory/SubCategory";
import Brand from "./pages/inventory/Brand";
import Units from "./pages/inventory/Units";
import Warranties from "./pages/inventory/Warranties";
import PrintBarcode from "./pages/inventory/PrintBarcode";
import PrintQR from "./pages/inventory/PrintQR";
import BulkUpload from "./pages/inventory/BulkUpload";

import ManageStock from "./pages/stock/ManageStock";
import StockAdjustment from "./pages/stock/StockAdjustment";
import StockTransfer from "./pages/stock/StockTransfer";
import StockBatches from "./pages/stock/StockBatches";
import StockAlertSetting from "./pages/stock/StockAlertSetting";
import StockValuationReport from "./pages/stock/StockValuationReport";

import SaleReports from "./pages/reports/SaleReports";
import PurchaseReports from "./pages/reports/PurchaseReports";
import InventoryReports from "./pages/reports/InventoryReports";
import InvoiceReports from "./pages/reports/InvoiceReports";
import SupplierReports from "./pages/reports/SupplierReports";
import CustomerReports from "./pages/reports/CustomerReports";
import ProductReports from "./pages/reports/ProductReports";
import ExpenseReports from "./pages/reports/ExpenseReports";
import IncomeReports from "./pages/reports/IncomeReports";
import TaxReports from "./pages/reports/TaxReports";
import ProfitLossReports from "./pages/reports/ProfitLossReports";
import AnnualReports from "./pages/reports/AnnualReports";

import Customer from "./pages/people/Customer";
import Billers from "./pages/people/Billers";
import Suppliers from "./pages/people/Supplier";
import Stores from "./pages/people/Store";
import WareHouses from "./pages/people/WareHouse";

import Expense from "./pages/finance&accounts/Expense";
import Income from "./pages/finance&accounts/Income";
import BankAccounts from "./pages/finance&accounts/BankAccounts";
import MoneyTransfer from "./pages/finance&accounts/MoneyTransfer";
import BalanceSheet from "./pages/finance&accounts/BalanceSheet";
import TrialBalance from "./pages/finance&accounts/TrialBalance";
import CashFlow from "./pages/finance&accounts/CashFlow";
import AccountStatement from "./pages/finance&accounts/AccountStatement";

import Employee from "./pages/hrm/Employee";
import Attendance from "./pages/hrm/Attendance";
import AddEmployee from "./pages/hrm/AddEmployee";
import Departments from "./pages/hrm/Departments";
import Designation from "./pages/hrm/Designation";
import Shifts from "./pages/hrm/Shifts";
import Leaves from "./pages/hrm/Leaves";
import Holidays from "./pages/hrm/Holidays";
import Payroll from "./pages/hrm/Payroll";

import Users from "./pages/userManagement/Users";
import RolesPermission from "./pages/userManagement/RolesPermission";
import DeleteAccountRequest from "./pages/userManagement/DeleteAccountRequest";
import SettingsPage from "./pages/settings/SettingsPage";
import AuditLogSettings from "./pages/settings/AuditLog";

import Purchase from "./pages/purchase/Purchases";
import PurchaseReturn from "./pages/purchase/PurchasesReturn";
import PurchaseOrder from "./pages/purchase/PurchasesOrder";

import Coupons from "./pages/promo/Coupons";
import GiftCard from "./pages/promo/GiftCard";
import Discount from "./pages/promo/Discount";

import OnlineOrders from "./pages/sales/OnlineOrders";
import POSOrders from "./pages/sales/POSOrders";
import Invoice from "./pages/sales/Invoice";
import SalesReturn from "./pages/sales/SalesReturn";
import Quotation from "./pages/sales/Quotation";
import SplitHoldBill from "./pages/sales/SplitHoldBill";
import ReturnExchange from "./pages/sales/ReturnExchange";
import MultiPaymentSupport from "./pages/sales/MultiPaymentSupport";
import POS1 from "./pages/sales/POS1";
import POS2 from "./pages/sales/POS2";
import POS3 from "./pages/sales/POS3";
import RemoteScanner from "./pages/sales/RemoteScanner";

import { CartProvider } from "@/context/CartContext1";
import { CurrencyProvider } from "@/context/CurrencyContext";
import { LanguageProvider } from "@/context/LanguageContext";
import UserLogin from "./pages/UserLogin";
import ComingSoon from "./pages/ComingSoon";
import MaintenancePage from "./pages/Maintenance";

import Messages from "./pages/topbar/Messages";
import Notifications from "./pages/topbar/Notifications";
import Profile from "./pages/profile/Profile";

import { logoutUser } from "@/services/authService";

import { Toaster } from "sonner";

function SimpleLayout() {
  return (
    <div className="h-screen bg-[#FBFBFB] dark:bg-slate-900 flex items-center justify-center">
      <Outlet />
    </div>
  );
}

function LogoutHandler() {
  useEffect(() => {
    logoutUser();
  }, []);

  return <Navigate to="/login" replace />;
}

function AppLayout() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const location = useLocation();

  const POS_LAYOUT_PATHS = [
    "/sales/pos/pos-1",
    "/sales/pos/pos-2",
    "/sales/pos/pos-3",
  ];

  const isPosPage = POS_LAYOUT_PATHS.some((p) =>
    location.pathname.startsWith(p)
  );

  return (
    <div className="h-screen bg-[#FBFBFB] dark:bg-slate-900/80 dark:from-slate-900 dark:via-slate-800 transition-all duration-500">
      <div className="flex h-full overflow-hidden">
        {!isPosPage && (
          <Sidebar
            collapsed={sidebarCollapsed}
            onToggle={() => setSidebarCollapsed(!sidebarCollapsed)}
          />
        )}

        <div className="flex-1 flex flex-col min-h-0">
          <Header
            sidebarCollapsed={sidebarCollapsed}
            onToggleSidebar={() => setSidebarCollapsed(!sidebarCollapsed)}
          />

          <main className="flex-1 overflow-y-auto no-scrollbar relative z-0">
            <div className="p-6">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}

const withPermission = (permission, element) => (
  <PermissionRoute permission={permission}>{element}</PermissionRoute>
);

function App() {
  return (
    <CurrencyProvider>
      <LanguageProvider>
        <CartProvider>
          <Routes>
        {/* Public landing page */}
        <Route path="/" element={<LandingPage />} />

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
        </Route>

        {/* Protected dashboard/app pages */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard/admin" element={withPermission("dashboard.view", <Dashboard />)} />
            <Route path="/dashboard/admin2" element={withPermission("dashboard.view", <Dashboard2 />)} />
            <Route path="/dashboard/sales" element={withPermission("dashboard.view", <SaleDashboard />)} />

            <Route path="/messages" element={<Messages />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />

            <Route path="/super-admin/dashboard" element={withPermission("superadmin.view", <DashBoard />)} />
            <Route path="/super-admin/companies" element={withPermission("superadmin.manage", <Companies />)} />
            <Route path="/super-admin/subscriptions" element={withPermission("superadmin.manage", <Subscriptions />)} />
            <Route path="/super-admin/packages" element={withPermission("superadmin.manage", <Packages />)} />
            <Route path="/super-admin/domain" element={withPermission("superadmin.manage", <Domain />)} />
            <Route path="/super-admin/transactions" element={withPermission("superadmin.manage", <PurchaseTransactions />)} />
            <Route path="/super-admin/overview" element={withPermission("superadmin.view", <SystemOverview />)} />
            <Route path="/super-admin/activity-log" element={withPermission("superadmin.view", <ActivityLog />)} />

            <Route path="/products" element={withPermission("products.view", <Product />)} />
            <Route path="/products/new" element={withPermission("products.create", <CreateProduct />)} />
            <Route path="/products/expired" element={withPermission("products.view", <ExpiredProducts />)} />
            <Route path="/products/low-stock" element={withPermission("products.view", <LowStocks />)} />
            <Route path="/categories" element={withPermission("categories.view", <Category />)} />
            <Route path="/sub-categories" element={withPermission("subCategories.view", <SubCategory />)} />
            <Route path="/brands" element={withPermission("brands.view", <Brand />)} />
            <Route path="/units" element={withPermission("units.view", <Units />)} />
            <Route path="/warranties" element={withPermission("warranties.view", <Warranties />)} />
            <Route path="/print/barcode" element={withPermission("products.view", <PrintBarcode />)} />
            <Route path="/print/qr" element={withPermission("products.view", <PrintQR />)} />
            <Route path="/bulk-upload" element={withPermission("products.create", <BulkUpload />)} />

            <Route path="/stock/manage" element={withPermission("stock.view", <ManageStock />)} />
            <Route path="/stock/adjustment" element={withPermission("stock.adjust", <StockAdjustment />)} />
            <Route path="/stock/transfer" element={withPermission("stock.transfer", <StockTransfer />)} />
            <Route path="/stock/batches" element={withPermission("stock.view", <StockBatches />)} />
            <Route path="/stock/alert-settings" element={withPermission("stock.update", <StockAlertSetting />)} />
            <Route
              path="/reports/stock-valuation"
              element={withPermission("reports.view", <StockValuationReport />)}
            />

            <Route path="/reports/sales-report" element={withPermission("reports.view", <SaleReports />)} />
            <Route
              path="/reports/purchases-report"
              element={withPermission("reports.view", <PurchaseReports />)}
            />
            <Route
              path="/reports/inventory-report"
              element={withPermission("reports.view", <InventoryReports />)}
            />
            <Route
              path="/reports/invoice-report"
              element={withPermission("reports.view", <InvoiceReports />)}
            />
            <Route
              path="/reports/supplier-report"
              element={withPermission("reports.view", <SupplierReports />)}
            />
            <Route
              path="/reports/customer-report"
              element={withPermission("reports.view", <CustomerReports />)}
            />
            <Route
              path="/reports/product-report"
              element={withPermission("reports.view", <ProductReports />)}
            />
            <Route
              path="/reports/expense-report"
              element={withPermission("reports.view", <ExpenseReports />)}
            />
            <Route
              path="/reports/income-report"
              element={withPermission("reports.view", <IncomeReports />)}
            />
            <Route
              path="/reports/tax-report"
              element={withPermission("reports.view", <TaxReports />)}
            />
            <Route
              path="/reports/profit-&-loss"
              element={withPermission("reports.view", <ProfitLossReports />)}
            />
            <Route
              path="/reports/annual-report"
              element={withPermission("reports.view", <AnnualReports />)}
            />

            <Route path="/peoples/customers" element={withPermission("customers.view", <Customer />)} />
            <Route path="/peoples/billers" element={withPermission("billers.view", <Billers />)} />
            <Route path="/peoples/suppliers" element={withPermission("suppliers.view", <Suppliers />)} />
            <Route path="/peoples/stores" element={withPermission("stores.view", <Stores />)} />
            <Route path="/peoples/warehouses" element={withPermission("warehouses.view", <WareHouses />)} />

            <Route path="/finance/expenses" element={withPermission("finance.view", <Expense />)} />
            <Route path="/finance/income" element={withPermission("finance.view", <Income />)} />
            <Route path="/finance/bank-accounts" element={withPermission("finance.bank.manage", <BankAccounts />)} />
            <Route path="/finance/money-transfer" element={withPermission("finance.transfer.manage", <MoneyTransfer />)} />
            <Route path="/finance/balance-sheet" element={withPermission("finance.view", <BalanceSheet />)} />
            <Route path="/finance/trial-balance" element={withPermission("finance.view", <TrialBalance />)} />
            <Route path="/finance/cash-flow" element={withPermission("finance.view", <CashFlow />)} />
            <Route path="/finance/account-statement" element={withPermission("finance.view", <AccountStatement />)} />

            <Route path="/hrm/employees" element={withPermission("hrm.view", <Employee />)} />
            <Route path="/hrm/attendance" element={withPermission("hrm.attendance.manage", <Attendance />)} />
            <Route path="/hrm/employees/add" element={withPermission("hrm.create", <AddEmployee />)} />
            <Route path="/hrm/departments" element={withPermission("hrm.view", <Departments />)} />
            <Route path="/hrm/designation" element={withPermission("hrm.view", <Designation />)} />
            <Route path="/hrm/shifts" element={withPermission("hrm.view", <Shifts />)} />
            <Route path="/hrm/leaves" element={withPermission("hrm.view", <Leaves />)} />
            <Route path="/hrm/holidays" element={withPermission("hrm.view", <Holidays />)} />
            <Route path="/hrm/payroll" element={withPermission("hrm.payroll.view", <Payroll />)} />

            <Route path="/user/users" element={withPermission("users.view", <Users />)} />
            <Route path="/user/roles-permission" element={withPermission("roles.view", <RolesPermission />)} />
            <Route path="/user/delete-account-request" element={withPermission("users.view", <DeleteAccountRequest />)} />

            <Route path="/purchases/purchases" element={withPermission("purchases.view", <Purchase />)} />
            <Route
              path="/purchases/purchases-return"
              element={withPermission("purchases.view", <PurchaseReturn />)}
            />
            <Route
              path="/purchases/purchases-order"
              element={withPermission("purchases.view", <PurchaseOrder />)}
            />

            <Route path="/promo/coupons" element={withPermission("promo.view", <Coupons />)} />
            <Route path="/promo/gift-card" element={withPermission("promo.view", <GiftCard />)} />
            <Route path="/promo/discount" element={withPermission("promo.view", <Discount />)} />

            <Route path="/sales/sales/online-orders" element={withPermission("sales.view", <OnlineOrders />)} />
            <Route path="/sales/sales/pos-orders" element={withPermission("sales.view", <POSOrders />)} />
            <Route path="/sales/invoice" element={withPermission("sales.view", <Invoice />)} />
            <Route path="/sales/sales-return" element={withPermission("sales.view", <SalesReturn />)} />
            <Route path="/sales/quotation" element={withPermission("sales.view", <Quotation />)} />
            <Route path="/sales/pos/split-hold-bill" element={withPermission("pos.view", <SplitHoldBill />)} />
            <Route path="/sales/pos/return-exchange" element={withPermission("pos.view", <ReturnExchange />)} />
            <Route path="/sales/pos/multi-payment-support" element={withPermission("pos.view", <MultiPaymentSupport />)} />
            <Route path="/sales/pos/pos-1" element={withPermission("pos.view", <POS1 />)} />
            <Route path="/sales/pos/pos-2" element={withPermission("pos.view", <POS2 />)} />
            <Route path="/sales/pos/pos-3" element={withPermission("pos.view", <POS3 />)} />

            <Route path="/settings/system/audit-log" element={withPermission("settings.view", <AuditLogSettings />)} />
            <Route path="/settings/:section" element={withPermission("settings.view", <SettingsPage />)} />
            <Route path="/settings/:section/:page" element={withPermission("settings.view", <SettingsPage />)} />

            <Route
              path="*"
              element={<Navigate to="/dashboard/admin" replace />}
            />
          </Route>
        </Route>

        {/* Final fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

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
  );
}

export default App;
