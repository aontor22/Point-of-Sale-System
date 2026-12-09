import {
    Package, Settings,
    Boxes,
    ClockFading,
    Fingerprint,
    LayoutList,
    LayoutGrid,
    Ribbon,
    ScanBarcode,
    ScanQrCode,
    Layers,
    ChartNoAxesCombined,
    ShoppingCart,
    FileSignal,
    FileOutput,
    BarChart,
    ChartNoAxesColumnIncreasing,
    UserCog,
    FileChartPie,
    BadgeDollarSign,
    ChartSpline,
    Users,
    UserLock,
    Handbag,
    FileUp,
    FileQuestion,
    FileStack,
    Landmark,
    Receipt,
    BadgeCent,
    FileMinusCorner,
    User,
    Shuffle,
    ShieldUser,
    Trash2,
    Store,
    GitCompareArrows,
    GitMerge,
    Calendar,
    Calendar1,
    FilePen,
    FileSliders,
    Scale,
    Info,
    FileX,
    Gift,
    Globe,
    Monitor,
    Smartphone,
    Bolt,
    BookOpenCheck,
    WalletCards,
    ClipboardCheck,
    CircleDollarSign,
    Factory
} from 'lucide-react';

import { MdOutlineOtherHouses } from "react-icons/md";
import { TbFileDollar, TbFileInfinity, TbSettingsDollar } from "react-icons/tb";
import { FaMoneyBillTransfer } from "react-icons/fa6";
import { LiaSearchDollarSolid } from "react-icons/lia";
import { RiCoupon3Line } from "react-icons/ri";



export const sidebarData = [
    {
        title: "Main",
        items: [
            {
                name: "Dashboard", icon: LayoutGrid, path: "/dashboard", subItems: [
                    { name: "Admin Dashboard", path: "/dashboard/admin" },
                    { name: "Admin Dashboard 2", path: "/dashboard/admin2" },
                    { name: "Sales Dashboard", path: "/dashboard/sales" }
                ]
            },
            {
                name: "Super Admin", icon: UserCog, path: "/super-admin", subItems: [
                    { name: "Dashboard", path: "/super-admin/dashboard" },
                    { name: "Companies", path: "/super-admin/companies" },
                    { name: "Subscriptions", path: "/super-admin/subscriptions" },
                    { name: "Packages", path: "/super-admin/packages" },
                    { name: "Domain", path: "/super-admin/domain" },
                    { name: "Purchase Transaction", path: "/super-admin/transactions" },
                    { name: "System Overview", path: "/super-admin/overview" },
                    { name: "Analytics & Reports", path: "/super-admin/reports" },
                    { name: "Activity Log", path: "/super-admin/activity-log" }
                ]
            }
        ]
    },
    {
        title: "Inventory",
        items: [
            { name: "Products", icon: Package, path: "/products" },
            { name: "Create Product", icon: FileUp, path: "/products/new" },
            { name: "Expired Products", icon: ClockFading, path: "/products/expired" },
            { name: "Low Stocks", icon: BarChart, path: "/products/low-stock" },
            { name: "Category", icon: LayoutList, path: "/categories" },
            { name: "Sub Category", icon: LayoutList, path: "/sub-categories" },
            { name: "Brands", icon: Ribbon, path: "/brands" },
            { name: "Units", icon: Package, path: "/units" },
            { name: "Warranties", icon: ShieldUser, path: "/warranties" },
            { name: "Print Barcode", icon: ScanBarcode, path: "/print/barcode" },
            { name: "Print QR Code", icon: ScanQrCode, path: "/print/qr" },
            { name: "Bulk Upload", icon: FileOutput, path: "/bulk-upload" }
        ]
    },
    {
        title: "Stock",
        items: [
            { name: "Manage Stock", icon: Settings, path: "/stock/manage" },
            { name: "Stock Batches", icon: Package, path: "/stock/batches" },
            { name: "Stock Adjustment", icon: Settings, path: "/stock/adjustment" },
            { name: "Stock Transfer", icon: Shuffle, path: "/stock/transfer" },
            { name: "Physical Stock Count", icon: ClipboardCheck, path: "/stock/physical-count" },
            { name: "Stock Alert Settings", icon: FileSignal, path: "/stock/alert-settings" },
            { name: "Stock Valuation Report", icon: FileChartPie, path: "/reports/stock-valuation" }
        ]
    },
    {
        title: "Manufacturing",
        items: [
            { name: "BOM & Manufacturing", icon: Factory, path: "/manufacturing", permission: ["manufacturing.bom.view", "manufacturing.order.view"] }
        ]
    }, {
        title: "Sales",
        items: [
            {
                name: "Sales", icon: ChartNoAxesCombined, path: "/sales/sales", subItems: [

                    { name: "Online Orders", path: "/sales/sales/online-orders" },
                    { name: "POS Orders", path: "/sales/sales/pos-orders" },

                ]
            },
            { name: "Invoice", icon: Receipt, path: "/sales/invoice" },
            { name: "Sales Return", icon: FileMinusCorner, path: "/sales/sales-return" },
            { name: "Quotation", icon: FileQuestion, path: "/sales/quotation" },
            {
                name: "POS", icon: ShoppingCart, path: "/sales/pos", subItems: [

                    { name: "Split/Hold Bill", path: "/sales/pos/split-hold-bill" },
                    { name: "Return/Exchange", path: "/sales/pos/return-exchange" },
                    { name: "Multi payment Support", path: "/sales/pos/multi-payment-support" },
                    { name: "POS 1", path: "/sales/pos/pos-1" },
                    { name: "POS 2", path: "/sales/pos/pos-2" },
                    { name: "POS 3", path: "/sales/pos/pos-3" },

                ]
            }
        ]
    },
    {
        title: "Reports",
        items: [
            { name: "Sales Report", icon: ChartNoAxesColumnIncreasing, path: "/reports/sales-report" },
            { name: "Purchase Report", icon: BarChart, path: "/reports/purchases-report" },
            { name: "Inventory Report", icon: Layers, path: "/reports/inventory-report" },
            { name: "Invoice Report", icon: Receipt, path: "/reports/invoice-report" },
            { name: "Supplier Report", icon: FileStack, path: "/reports/supplier-report" },
            { name: "Customer Report", icon: Users, path: "/reports/customer-report" },
            { name: "Product Report", icon: Package, path: "/reports/product-report" },
            { name: "Expense Report", icon: BadgeCent, path: "/reports/expense-report" },
            { name: "Income Report", icon: BadgeDollarSign, path: "/reports/income-report" },
            { name: "Tax Report", icon: Landmark, path: "/reports/tax-report" },
            { name: "Profit & Loss", icon: ChartSpline, path: "/reports/profit-&-loss" },
            { name: "Annual Report", icon: FileChartPie, path: "/reports/annual-report" },
        ]
    },
    {
        title: "Peoples",
        items: [
            { name: "Customers", icon: Users, path: "/peoples/customers" },
            { name: "Billers", icon: User, path: "/peoples/billers" },
            { name: "Suppliers", icon: Handbag, path: "/peoples/suppliers" },
            { name: "Stores", icon: Store, path: "/peoples/stores" },
            { name: "Warehouses", icon: Boxes, path: "/peoples/warehouses" },
        ]
    },
    {
        title: "Purchases",
        items: [
            { name: "Purchases", icon: ShoppingCart, path: "/purchases/purchases" },
            { name: "Purchases Order", icon: FileQuestion, path: "/purchases/purchases-order" },
            { name: "Purchases Return", icon: FileUp, path: "/purchases/purchases-return" },
            { name: "Landed Cost Allocation", icon: CircleDollarSign, path: "/purchases/landed-costs" },
        ]
    },
    {
        title: "Promo",
        items: [
            { name: "Coupons", icon: RiCoupon3Line, path: "/promo/coupons" },
            { name: "Gift Card", icon: Gift, path: "/promo/gift-card" },
            { name: "Discount", icon: FileX, path: "/promo/discount" },
        ]
    },
    {
        title: "Finance & Accounts",
        items: [
            { name: "Expenses", icon: FileSliders, path: "/finance/expenses" },
            { name: "Income", icon: FilePen, path: "/finance/income" },
            { name: "Bank Accounts", icon: Landmark, path: "/finance/bank-accounts" },
            { name: "Money Transfer", icon: FaMoneyBillTransfer, path: "/finance/money-transfer" },
            { name: "Balance Sheet", icon: Scale, path: "/finance/balance-sheet" },
            { name: "Trial Balance", icon: Info, path: "/finance/trial-balance" },
            { name: "Cash Flow", icon: LiaSearchDollarSolid, path: "/finance/cash-flow" },
            { name: "Account Statement", icon: TbFileInfinity, path: "/finance/account-statement" },
            { name: "Party Ledger", icon: BookOpenCheck, path: "/finance/party-ledger" },
            { name: "Finance Operations", icon: WalletCards, path: "/finance/operations" },
            { name: "Accounting Control", icon: BookOpenCheck, path: "/finance/accounting" },
        ]
    },
    {
        title: "HRM",
        items: [
            { name: "Employees", icon: User, path: "/hrm/employees" },
            { name: "Departments", icon: MdOutlineOtherHouses, path: "/hrm/departments" },
            { name: "Designation", icon: GitMerge, path: "/hrm/designation" },
            { name: "Shifts", icon: Shuffle, path: "/hrm/shifts" },
            { name: "Attendance", icon: UserCog, path: "/hrm/attendance" },
            { name: "My Attendance", icon: Fingerprint, path: "/hrm/my-attendance" },
            { name: "Leaves", icon: Calendar, path: "/hrm/leaves" },
            { name: "Holidays", icon: Calendar1, path: "/hrm/holidays" },
            { name: "Payroll", icon: TbFileDollar, path: "/hrm/payroll" },
        ]
    },
    {
        title: "User Management",
        items: [
            { name: "Users", icon: ShieldUser, path: "/user/users" },
            { name: "Roles & Permissions", icon: GitCompareArrows, path: "/user/roles-permission" },
            { name: "Delete Account Request", icon: Trash2, path: "/user/delete-account-request" },
        ]
    },
    {
        title: "Settings",
        items: [
            {
                name: "General Settings", icon: Settings, path: "/settings/general", subItems: [
                    { name: "Company Profile", path: "/settings/general/company-profile" },
                    { name: "Localization", path: "/settings/general/localization" },
                    { name: "Business Hours", path: "/settings/general/business-hours" },
                    { name: "Invoice & Receipt", path: "/settings/general/invoice-receipt" },
                    { name: "Notifications", path: "/settings/general/notifications" },
                ]
            },
            {
                name: "Website Settings", icon: Globe, path: "/settings/website", subItems: [
                    { name: "SEO Settings", path: "/settings/website/seo" },
                    { name: "Website Theme", path: "/settings/website/theme" },
                    { name: "Homepage Content", path: "/settings/website/homepage" },
                    { name: "Social Links", path: "/settings/website/social-links" },
                    { name: "Footer Settings", path: "/settings/website/footer" },
                ]
            },
            {
                name: "App Settings", icon: Smartphone, path: "/settings/app", subItems: [
                    { name: "App Basic", path: "/settings/app/basic" },
                    { name: "App Appearance", path: "/settings/app/appearance" },
                    { name: "Push Notifications", path: "/settings/app/push-notifications" },
                    { name: "POS Settings", path: "/settings/app/pos-settings" },
                    { name: "Mobile App", path: "/settings/app/mobile" },
                ]
            },
            {
                name: "System Settings", icon: Monitor, path: "/settings/system", subItems: [
                    { name: "Security Settings", path: "/settings/system/security" },
                    { name: "Backup Settings", path: "/settings/system/backup" },
                    { name: "Cloudinary Usage", path: "/settings/system/cloudinary-usage" },
                    { name: "Maintenance Mode", path: "/settings/system/maintenance" },
                    { name: "Email Settings", path: "/settings/system/email" },
                    { name: "Audit Log", path: "/settings/system/audit-log" },
                    { name: "Audit History", path: "/settings/system/audit-history" },
                ]
            },
            {
                name: "Financial Settings", icon: TbSettingsDollar, path: "/settings/financial", subItems: [
                    { name: "Tax Settings", path: "/settings/financial/tax" },
                    { name: "Currency Settings", path: "/settings/financial/currency" },
                    { name: "Payment Methods", path: "/settings/financial/payment-methods" },
                    { name: "Expense Settings", path: "/settings/financial/expense" },
                    { name: "Invoice Payment", path: "/settings/financial/invoice-payment" },
                ]
            },
            {
                name: "Other Settings", icon: Bolt, path: "/settings/other", subItems: [
                    { name: "Printer Settings", path: "/settings/other/printer" },
                    { name: "Barcode Settings", path: "/settings/other/barcode" },
                    { name: "Terms & Conditions", path: "/settings/other/terms" },
                    { name: "Custom Fields", path: "/settings/other/custom-fields" },
                    { name: "Integrations", path: "/settings/other/integrations" },
                ]
            },
            { name: "Logout", icon: UserLock, path: "/logout", isLogout: true }
        ]
    }
];

