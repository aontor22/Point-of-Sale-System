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

import ProtectedRoute from "@/routes/ProtectedRoute";
import PublicOnlyRoute from "@/routes/PublicOnlyRoute";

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

import { CartProvider } from "@/context/CartContext1";
import UserLogin from "./pages/UserLogin";
import ComingSoon from "./pages/ComingSoon";
import MaintenancePage from "./pages/Maintenance";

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

function App() {
  return (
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

        {/* Public simple pages */}
        <Route element={<SimpleLayout />}>
          <Route path="/coming-soon" element={<ComingSoon />} />
          <Route path="/maintenance" element={<MaintenancePage />} />
        </Route>

        {/* Protected dashboard/app pages */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard/admin" element={<Dashboard />} />
            <Route path="/dashboard/admin2" element={<Dashboard2 />} />
            <Route path="/dashboard/sales" element={<SaleDashboard />} />

            <Route path="/super-admin/dashboard" element={<DashBoard />} />
            <Route path="/super-admin/companies" element={<Companies />} />
            <Route path="/super-admin/subscriptions" element={<Subscriptions />} />

            <Route path="/products" element={<Product />} />
            <Route path="/products/new" element={<CreateProduct />} />
            <Route path="/products/expired" element={<ExpiredProducts />} />
            <Route path="/products/low-stock" element={<LowStocks />} />
            <Route path="/categories" element={<Category />} />
            <Route path="/sub-categories" element={<SubCategory />} />
            <Route path="/brands" element={<Brand />} />
            <Route path="/units" element={<Units />} />
            <Route path="/warranties" element={<Warranties />} />
            <Route path="/print/barcode" element={<PrintBarcode />} />
            <Route path="/print/qr" element={<PrintQR />} />
            <Route path="/bulk-upload" element={<BulkUpload />} />

            <Route path="/stock/manage" element={<ManageStock />} />
            <Route path="/stock/adjustment" element={<StockAdjustment />} />
            <Route path="/stock/transfer" element={<StockTransfer />} />
            <Route path="/stock/alert-settings" element={<StockAlertSetting />} />
            <Route
              path="/reports/stock-valuation"
              element={<StockValuationReport />}
            />

            <Route path="/reports/sales-report" element={<SaleReports />} />
            <Route
              path="/reports/purchases-report"
              element={<PurchaseReports />}
            />
            <Route
              path="/reports/inventory-report"
              element={<InventoryReports />}
            />
            <Route
              path="/reports/invoice-report"
              element={<InvoiceReports />}
            />
            <Route
              path="/reports/supplier-report"
              element={<SupplierReports />}
            />
            <Route
              path="/reports/customer-report"
              element={<CustomerReports />}
            />
            <Route
              path="/reports/product-report"
              element={<ProductReports />}
            />
            <Route
              path="/reports/expense-report"
              element={<ExpenseReports />}
            />
            <Route
              path="/reports/income-report"
              element={<IncomeReports />}
            />
            <Route
              path="/reports/tax-report"
              element={<TaxReports />}
            />
            <Route
              path="/reports/profit-&-loss"
              element={<ProfitLossReports />}
            />
            <Route
              path="/reports/annual-report"
              element={<AnnualReports />}
            />

            <Route path="/peoples/customers" element={<Customer />} />
            <Route path="/peoples/billers" element={<Billers />} />
            <Route path="/peoples/suppliers" element={<Suppliers />} />
            <Route path="/peoples/stores" element={<Stores />} />
            <Route path="/peoples/warehouses" element={<WareHouses />} />

            <Route path="/finance/expenses" element={<Expense />} />
            <Route path="/finance/income" element={<Income />} />
            <Route path="/finance/bank-accounts" element={<BankAccounts />} />
            <Route path="/finance/money-transfer" element={<MoneyTransfer />} />
            <Route path="/finance/balance-sheet" element={<BalanceSheet />} />
            <Route path="/finance/trial-balance" element={<TrialBalance />} />
            <Route path="/finance/cash-flow" element={<CashFlow />} />
            <Route path="/finance/account-statement" element={<AccountStatement />} />

            <Route path="/hrm/employees" element={<Employee />} />
            <Route path="/hrm/attendance" element={<Attendance />} />
            <Route path="/hrm/employees/add" element={<AddEmployee />} />
            <Route path="/hrm/departments" element={<Departments />} />
            <Route path="/hrm/designation" element={<Designation />} />
            <Route path="/hrm/shifts" element={<Shifts />} />
            <Route path="/hrm/leaves" element={<Leaves />} />
            <Route path="/hrm/holidays" element={<Holidays />} />
            <Route path="/hrm/payroll" element={<Payroll />} />

            <Route path="/user/users" element={<Users />} />

            <Route path="/purchases/purchases" element={<Purchase />} />
            <Route
              path="/purchases/purchases-return"
              element={<PurchaseReturn />}
            />
            <Route
              path="/purchases/purchases-order"
              element={<PurchaseOrder />}
            />

            <Route path="/promo/coupons" element={<Coupons />} />
            <Route path="/promo/gift-card" element={<GiftCard />} />
            <Route path="/promo/discount" element={<Discount />} />

            <Route path="/sales/sales/online-orders" element={<OnlineOrders />} />
            <Route path="/sales/sales/pos-orders" element={<POSOrders />} />
            <Route path="/sales/invoice" element={<Invoice />} />
            <Route path="/sales/sales-return" element={<SalesReturn />} />
            <Route path="/sales/quotation" element={<Quotation />} />
            <Route path="/sales/pos/split-hold-bill" element={<SplitHoldBill />} />
            <Route path="/sales/pos/return-exchange" element={<ReturnExchange />} />
            <Route path="/sales/pos/multi-payment-support" element={<MultiPaymentSupport />} />
            <Route path="/sales/pos/pos-1" element={<POS1 />} />
            <Route path="/sales/pos/pos-2" element={<POS2 />} />
            <Route path="/sales/pos/pos-3" element={<POS3 />} />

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
  );
}

export default App;