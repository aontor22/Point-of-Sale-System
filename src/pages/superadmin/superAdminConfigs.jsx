import { Building2, CreditCard, Globe2, PackageCheck } from "lucide-react";
import { formatCurrencyBreakdown, formatSuperAdminCurrency } from "@/utils/superAdminFormat";

import {
  createSuperAdminDomain,
  createSuperAdminPackage,
  createSuperAdminTransaction,
  deleteSuperAdminActivityLog,
  deleteSuperAdminDomain,
  deleteSuperAdminPackage,
  deleteSuperAdminTransaction,
  getSuperAdminActivityLog,
  getSuperAdminDomains,
  getSuperAdminPackages,
  getSuperAdminTransactions,
  updateSuperAdminDomain,
  updateSuperAdminPackage,
  updateSuperAdminTransaction,
} from "@/services/superAdminService";

export const currency = formatSuperAdminCurrency;

export const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "2-digit",
    year: "numeric",
  });
};

export const normalizeStatus = (value) => {
  if (value === true) return "Active";
  if (value === false) return "Inactive";
  return String(value || "-")
    .replace(/_/g, " ")
    .toLowerCase()
    .split(" ")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

export const statusClass = (value) => {
  const normalized = normalizeStatus(value).toLowerCase();

  if (["active", "connected", "healthy", "success", "paid", "approved", "completed"].includes(normalized)) {
    return "bg-green-600 text-white";
  }

  if (["pending", "warning", "processing", "trial"].includes(normalized)) {
    return "bg-amber-500 text-white";
  }

  if (["failed", "inactive", "expired", "cancelled", "suspended", "refunded"].includes(normalized)) {
    return "bg-red-600 text-white";
  }

  return "bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100";
};

export const getValue = (row, key) => key.split(".").reduce((obj, item) => obj?.[item], row);

export const renderCell = (row, column) => {
  const value = getValue(row, column.key);

  if (column.type === "currency") return currency(value, row.currency);
  if (column.type === "date") return formatDate(value);
  if (column.type === "status") {
    return (
      <span className={`inline-flex min-w-20 justify-center rounded-full px-3 py-1 text-xs font-medium ${statusClass(value)}`}>
        {normalizeStatus(value)}
      </span>
    );
  }
  if (column.render) return column.render(value, row);
  return value ?? "-";
};

const statusOptions = [
  { label: "Active", value: "Active" },
  { label: "Inactive", value: "Inactive" },
  { label: "Pending", value: "Pending" },
  { label: "Connected", value: "Connected" },
  { label: "Expired", value: "Expired" },
  { label: "Paid", value: "Paid" },
  { label: "Failed", value: "Failed" },
  { label: "Refunded", value: "Refunded" },
];


const getTransactionFormFields = (referenceOptions = {}) => {
  const companies = Array.isArray(referenceOptions.companies) ? referenceOptions.companies : [];
  const packages = Array.isArray(referenceOptions.packages) ? referenceOptions.packages : [];

  return [
    { name: "transactionNo", label: "Transaction No", placeholder: "Auto-generated when blank" },
    {
      name: "companyId",
      label: "Company",
      type: "select",
      required: true,
      options: companies.map((company) => ({
        label: `${company.name}${company.email ? ` (${company.email})` : ""}${company.status ? "" : " - Inactive"}`,
        value: company.id,
      })),
    },
    {
      name: "packageId",
      label: "Package",
      type: "select",
      required: true,
      options: packages.map((item) => ({
        label: `${item.name}${item.code ? ` (${item.code})` : ""}${String(item.status || "").toLowerCase() === "active" ? "" : ` - ${item.status}`}`,
        value: item.id,
      })),
      onChangeValue: (value, previous) => {
        const selected = packages.find((item) => item.id === value);
        return {
          ...previous,
          packageId: value,
          amount: selected?.price ?? previous.amount ?? 0,
          billingCycle: selected?.billingCycle || previous.billingCycle || "Monthly",
        };
      },
    },
    { name: "paymentMethod", label: "Payment Method", type: "select", options: ["Card", "Bank", "Cash", "Bkash", "Nagad", "Stripe", "Paypal"].map((item) => ({ label: item, value: item })) },
    { name: "amount", label: "Amount", type: "number", required: true, min: 0, step: "0.01" },
    { name: "currency", label: "Currency", type: "select", options: ["USD", "BDT"].map((item) => ({ label: item, value: item })) },
    { name: "status", label: "Status", type: "select", options: ["Paid", "Pending", "Failed", "Refunded"].map((item) => ({ label: item, value: item })) },
    { name: "billingCycle", label: "Billing Cycle", type: "select", options: ["Monthly", "Yearly", "Lifetime"].map((item) => ({ label: item, value: item })) },
    { name: "autoRenew", label: "Auto Renew", type: "select", options: [{ label: "Yes", value: "true" }, { label: "No", value: "false" }] },
    { name: "purchaseDate", label: "Purchase Date", type: "date" },
    { name: "expiryDate", label: "Expiry Date", type: "date" },
    { name: "note", label: "Note" },
  ];
};

export const packageConfig = {
  key: "packages",
  title: "Packages",
  singleTitle: "Package",
  description: "Create and manage SaaS packages for POS customers.",
  breadcrumb: "Packages",
  dataKey: "packages",
  getList: getSuperAdminPackages,
  createItem: createSuperAdminPackage,
  updateItem: updateSuperAdminPackage,
  deleteItem: deleteSuperAdminPackage,
  searchPlaceholder: "Search package name, code, features",
  statusOptions: ["Active", "Inactive", "Trial"],
  datePlaceholder: "Filter by created date",
  filters: [
    { key: "billingCycle", label: "Billing Cycle", allLabel: "All Billing Cycles" },
  ],
  columns: [
    { key: "packageName", label: "Package Name" },
    { key: "packageCode", label: "Code" },
    { key: "price", label: "Price", type: "currency" },
    { key: "billingCycle", label: "Billing Cycle" },
    { key: "maxUsers", label: "Users" },
    { key: "maxStores", label: "Stores" },
    { key: "gracePeriodDays", label: "Grace Days" },
    { key: "status", label: "Status", type: "status" },
  ],
  summaryCards: (summary = {}) => [
    { title: "Total Packages", amount: summary.total || 0, period: "All packages", tone: "blue", icon: <PackageCheck className="h-6 w-6" /> },
    { title: "Active Packages", amount: summary.active || 0, period: "Currently active", tone: "emerald", icon: <PackageCheck className="h-6 w-6" /> },
    { title: "Package Value", amount: currency(summary.totalValue || 0), period: "Total listed price", tone: "violet", icon: <CreditCard className="h-6 w-6" /> },
    { title: "Average Price", amount: currency(summary.averagePrice || 0), period: "Average package price", tone: "amber", icon: <CreditCard className="h-6 w-6" /> },
  ],
  formFields: [
    { name: "packageName", label: "Package Name", required: true },
    { name: "packageCode", label: "Package Code" },
    { name: "price", label: "Price", type: "number", required: true },
    { name: "billingCycle", label: "Billing Cycle", type: "select", options: ["Monthly", "Yearly", "Lifetime"].map((item) => ({ label: item, value: item })) },
    { name: "maxUsers", label: "Max Users", type: "number" },
    { name: "maxStores", label: "Max Stores", type: "number", min: 1 },
    { name: "gracePeriodDays", label: "Grace Period (Days)", type: "number", min: 0, max: 90 },
    { name: "features", label: "Features", placeholder: "POS, Inventory, Reports" },
    { name: "description", label: "Description" },
    { name: "status", label: "Status", type: "select", options: ["Active", "Inactive", "Trial"].map((item) => ({ label: item, value: item })) },
  ],
  initialData: { packageName: "", packageCode: "", price: 0, billingCycle: "Monthly", maxUsers: 1, maxStores: 1, gracePeriodDays: 7, features: "", description: "", status: "Active" },
};

export const domainConfig = {
  key: "domains",
  title: "Domain Management",
  singleTitle: "Domain",
  description: "Track client domains, SSL, providers and renewals.",
  breadcrumb: "Domain",
  dataKey: "domains",
  getList: getSuperAdminDomains,
  createItem: createSuperAdminDomain,
  updateItem: updateSuperAdminDomain,
  deleteItem: deleteSuperAdminDomain,
  searchPlaceholder: "Search company, domain, provider",
  statusOptions: ["Connected", "Pending", "Expired", "Inactive"],
  datePlaceholder: "Filter by created date",
  filters: [
    { key: "provider", label: "Provider", allLabel: "All Providers" },
    { key: "plan", label: "Plan", allLabel: "All Plans" },
    { key: "sslStatus", label: "SSL Status", allLabel: "All SSL Statuses" },
  ],
  columns: [
    { key: "companyName", label: "Company" },
    { key: "domain", label: "Domain" },
    { key: "provider", label: "Provider" },
    { key: "plan", label: "Plan" },
    { key: "sslStatus", label: "SSL", type: "status" },
    { key: "renewalDate", label: "Renewal", type: "date" },
    { key: "status", label: "Status", type: "status" },
  ],
  summaryCards: (summary = {}) => [
    { title: "Total Domains", amount: summary.total || 0, period: "Tracked domains", tone: "blue", icon: <Globe2 className="h-6 w-6" /> },
    { title: "Connected", amount: summary.connected || 0, period: "Live domains", tone: "emerald", icon: <Globe2 className="h-6 w-6" /> },
    { title: "Active SSL", amount: summary.activeSsl || 0, period: "SSL status active", tone: "violet", icon: <Globe2 className="h-6 w-6" /> },
    { title: "Renewal Soon", amount: summary.renewalSoon || 0, period: "Within 30 days", tone: "amber", icon: <Globe2 className="h-6 w-6" /> },
  ],
  formFields: [
    { name: "companyName", label: "Company Name", required: true },
    { name: "domain", label: "Domain", required: true },
    { name: "provider", label: "Provider" },
    { name: "plan", label: "Plan", type: "select", options: ["Starter", "Standard", "Business", "Enterprise"].map((item) => ({ label: item, value: item })) },
    { name: "sslStatus", label: "SSL Status", type: "select", options: ["Active", "Pending", "Expired"].map((item) => ({ label: item, value: item })) },
    { name: "renewalDate", label: "Renewal Date", type: "date" },
    { name: "status", label: "Status", type: "select", options: ["Connected", "Pending", "Expired", "Inactive"].map((item) => ({ label: item, value: item })) },
    { name: "note", label: "Note" },
  ],
  initialData: { companyName: "", domain: "", provider: "Cloudflare", plan: "Business", sslStatus: "Active", renewalDate: "", status: "Connected", note: "" },
};

export const transactionConfig = {
  key: "transactions",
  title: "Purchase Transactions",
  singleTitle: "Purchase Transaction",
  description: "Monitor super admin package purchase transactions.",
  breadcrumb: "Purchase Transaction",
  dataKey: "transactions",
  getList: getSuperAdminTransactions,
  createItem: createSuperAdminTransaction,
  updateItem: updateSuperAdminTransaction,
  deleteItem: deleteSuperAdminTransaction,
  searchPlaceholder: "Search transaction, company, package",
  statusOptions: ["Paid", "Pending", "Failed", "Refunded"],
  datePlaceholder: "Filter by purchase date",
  filters: [
    { key: "packageName", label: "Package", allLabel: "All Packages" },
    { key: "paymentMethod", label: "Payment Method", allLabel: "All Payment Methods" },
    { key: "currency", label: "Currency", allLabel: "All Currencies" },
  ],
  columns: [
    { key: "transactionNo", label: "Transaction No" },
    { key: "companyName", label: "Company" },
    { key: "packageName", label: "Package" },
    { key: "paymentMethod", label: "Payment" },
    { key: "amount", label: "Amount", type: "currency" },
    { key: "billingCycle", label: "Billing Cycle" },
    { key: "autoRenew", label: "Auto Renew", render: (value) => value ? "Yes" : "No" },
    { key: "status", label: "Status", type: "status" },
    { key: "purchaseDate", label: "Purchase Date", type: "date" },
    { key: "expiryDate", label: "Expiry", type: "date" },
  ],
  summaryCards: (summary = {}) => [
    { title: "Transactions", amount: summary.total || 0, period: "All records", tone: "blue", icon: <CreditCard className="h-6 w-6" /> },
    { title: "Total Amount", amount: formatCurrencyBreakdown(summary.amountByCurrency, summary.currency), period: "Separated by currency", tone: "emerald", icon: <CreditCard className="h-6 w-6" /> },
    { title: "Paid", amount: summary.paid || 0, period: "Paid transactions", tone: "violet", icon: <CreditCard className="h-6 w-6" /> },
    { title: "Pending", amount: summary.pending || 0, period: "Need follow-up", tone: "amber", icon: <CreditCard className="h-6 w-6" /> },
  ],
  getFormFields: getTransactionFormFields,
  requiresReferenceOptions: true,
  initialData: { transactionNo: "", companyId: "", packageId: "", paymentMethod: "Card", amount: 0, currency: "USD", status: "Paid", billingCycle: "Monthly", autoRenew: "false", purchaseDate: new Date().toISOString().slice(0, 10), expiryDate: "", note: "" },
};

export const activityLogConfig = {
  key: "activity-log",
  title: "Activity Log",
  singleTitle: "Activity Log",
  description: "Track super admin and system activity.",
  breadcrumb: "Activity Log",
  dataKey: "logs",
  getList: getSuperAdminActivityLog,
  deleteItem: deleteSuperAdminActivityLog,
  searchPlaceholder: "Search module, action, title, actor",
  statusOptions: ["Success", "Warning", "Failed"],
  datePlaceholder: "Filter by activity date",
  filters: [
    { key: "module", label: "Module", optionsKey: "modules", allLabel: "All Modules" },
  ],
  columns: [
    { key: "module", label: "Module" },
    { key: "action", label: "Action" },
    { key: "title", label: "Title" },
    { key: "actorName", label: "Actor" },
    { key: "actorRole", label: "Role" },
    { key: "status", label: "Status", type: "status" },
    { key: "createdAt", label: "Created At", type: "date" },
  ],
  summaryCards: (summary = {}) => [
    { title: "Total Logs", amount: summary.total || 0, period: "All activity", tone: "blue", icon: <Building2 className="h-6 w-6" /> },
    { title: "Success", amount: summary.success || 0, period: "Successful actions", tone: "emerald", icon: <Building2 className="h-6 w-6" /> },
    { title: "Warning", amount: summary.warning || 0, period: "Warning events", tone: "amber", icon: <Building2 className="h-6 w-6" /> },
    { title: "Failed", amount: summary.failed || 0, period: "Failed events", tone: "red", icon: <Building2 className="h-6 w-6" /> },
  ],
};

export const superAdminStatusOptions = statusOptions;
