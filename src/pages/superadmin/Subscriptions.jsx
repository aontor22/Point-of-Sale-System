import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import DynamicFormModal from "@/components/common/DynamicFormModal";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import Footer from "@/components/ui/Footer";
import ProductsDate from "@/components/ui/ProductsDate";
import StatView from "@/components/view/subscriptionStatView";
import PreSubView from "@/components/view/preSubView";
import { SubscriptionTrendsCard } from "@/components/ui/superAdmin/Subscription/SubscriptionTrendsCard";
import { RevenueGrowthCard } from "@/components/ui/superAdmin/Subscription/RevenueGrowthCard";

import { appToast } from "@/components/ui/AppToast";
import {
    activateSuperAdminSubscription,
    cancelSuperAdminSubscription,
    createSuperAdminTransaction,
    deleteSuperAdminTransaction,
    getSuperAdminSubscriptions,
    reconcileSuperAdminSubscriptions,
    renewSuperAdminSubscription,
    updateSuperAdminTransaction,
} from "@/services/superAdminService";
import {
    exportSuperAdminRows,
    fetchAllSuperAdminRows,
} from "@/utils/superAdminExport";
import { currency } from "./superAdminConfigs";

import {
    MoreHorizontal,
    Filter,
    Download,
    Search,
    Edit,
    Eye,
    Trash2,
    Plus,
    Building2,
    Loader2,
    RefreshCw,
    RotateCcw,
    Ban,
    X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";
import ButtonComponent from "@/components/ui/ChangeButton";

const toDateParam = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return undefined;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const dateInputValue = (value) => {
    if (!value || value === "-") return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().slice(0, 10);
};

const getSubscriptionFields = (referenceOptions = {}) => {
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
        {
            name: "paymentMethod",
            label: "Payment Method",
            type: "select",
            options: ["Card", "Bank", "Cash", "Bkash", "Nagad", "Stripe", "Paypal"].map((item) => ({ label: item, value: item })),
        },
        { name: "amount", label: "Amount", type: "number", required: true, min: 0, step: "0.01" },
        {
            name: "currency",
            label: "Currency",
            type: "select",
            options: ["USD", "BDT"].map((item) => ({ label: item, value: item })),
        },
        {
            name: "status",
            label: "Status",
            type: "select",
            options: ["Paid", "Pending", "Failed", "Refunded"].map((item) => ({ label: item, value: item })),
        },
        {
            name: "billingCycle",
            label: "Billing Cycle",
            type: "select",
            options: ["Monthly", "Yearly", "Lifetime"].map((item) => ({ label: item, value: item })),
        },
        {
            name: "autoRenew",
            label: "Auto Renew",
            type: "select",
            options: [{ label: "Yes", value: "true" }, { label: "No", value: "false" }],
        },
        { name: "purchaseDate", label: "Start Date", type: "date" },
        { name: "expiryDate", label: "Renewal Date", type: "date" },
        { name: "note", label: "Note" },
    ];
};

const subscriptionViewFields = [
    { key: "company", label: "Company" },
    { key: "subscription", label: "Plan" },
    { key: "price", label: "Price", render: (value, row) => currency(value, row?.currency) },
    { key: "currency", label: "Currency" },
    { key: "billing", label: "Billing" },
    { key: "status", label: "Payment Status" },
    { key: "lifecycleStatus", label: "Lifecycle" },
    { key: "isCurrent", label: "Current", render: (value) => value ? "Yes" : "No" },
    { key: "paymentMethod", label: "Payment Method" },
    { key: "startDate", label: "Start Date" },
    { key: "renewalDate", label: "Renewal Date" },
    { key: "autoRenew", label: "Auto Renew" },
];

const subscriptionExportColumns = [
    { key: "transactionNo", label: "Transaction No" },
    { key: "company", label: "Company" },
    { key: "subscription", label: "Plan" },
    { key: "price", label: "Price", type: "currency" },
    { key: "billing", label: "Billing" },
    { key: "status", label: "Payment Status" },
    { key: "lifecycleStatus", label: "Lifecycle" },
    { key: "isCurrent", label: "Current", render: (value) => value ? "Yes" : "No" },
    { key: "paymentMethod", label: "Payment Method" },
    { key: "purchaseDate", label: "Start Date", type: "date" },
    { key: "expiryDate", label: "Renewal Date", type: "date" },
    { key: "autoRenew", label: "Auto Renew" },
];

const emptySubscription = {
    transactionNo: "",
    companyId: "",
    packageId: "",
    paymentMethod: "Card",
    amount: 0,
    currency: "USD",
    status: "Paid",
    billingCycle: "Monthly",
    autoRenew: "false",
    purchaseDate: new Date().toISOString().slice(0, 10),
    expiryDate: "",
    note: "",
};

const mapSubscriptionInitialData = (row) => ({
    transactionNo: row?.transactionNo || "",
    companyId: row?.companyId || "",
    packageId: row?.packageId || "",
    paymentMethod: row?.paymentMethod === "-" ? "Card" : row?.paymentMethod || "Card",
    amount: row?.price || row?.amount || 0,
    currency: row?.currency || "USD",
    status: row?.status || "Paid",
    billingCycle: row?.billingCycle || row?.billing || "Monthly",
    autoRenew: row?.autoRenewEnabled ? "true" : "false",
    purchaseDate: dateInputValue(row?.purchaseDate || row?.startDate),
    expiryDate: dateInputValue(row?.expiryDate || row?.renewalDate),
    note: row?.note || "",
});


const renewalFields = [
    { name: "transactionNo", label: "New Transaction No", placeholder: "Auto-generated when blank" },
    { name: "paymentMethod", label: "Payment Method", type: "select", options: ["Card", "Bank", "Cash", "Bkash", "Nagad", "Stripe", "Paypal"].map((item) => ({ label: item, value: item })) },
    { name: "amount", label: "Amount", type: "number", required: true, min: 0, step: "0.01" },
    { name: "currency", label: "Currency", type: "select", options: ["USD", "BDT"].map((item) => ({ label: item, value: item })) },
    { name: "billingCycle", label: "Billing Cycle", type: "select", options: ["Monthly", "Yearly", "Lifetime"].map((item) => ({ label: item, value: item })) },
    { name: "autoRenew", label: "Auto Renew", type: "select", options: [{ label: "Yes", value: "true" }, { label: "No", value: "false" }] },
    { name: "expiryDate", label: "Custom Expiry Date", type: "date" },
    { name: "note", label: "Note" },
];

const cancellationFields = [
    {
        name: "immediate",
        label: "Cancellation Mode",
        type: "select",
        required: true,
        options: [
            { label: "At end of current period", value: "false" },
            { label: "Immediately revoke access", value: "true" },
        ],
    },
];

const lifecycleClass = (value) => {
    const state = String(value || "Pending").toLowerCase();
    if (["active", "trial"].includes(state)) return "bg-emerald-100 text-emerald-700";
    if (["grace", "renewal due", "pending"].includes(state)) return "bg-amber-100 text-amber-700";
    if (["expired", "cancelled", "failed", "refunded"].includes(state)) return "bg-red-100 text-red-700";
    return "bg-slate-100 text-slate-700";
};

const Subscriptions = () => {
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [lifecycleFilter, setLifecycleFilter] = useState("all");
    const [planFilter, setPlanFilter] = useState("all");
    const [currencyFilter, setCurrencyFilter] = useState("all");
    const [paymentMethodFilter, setPaymentMethodFilter] = useState("all");
    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({});
    const [tiers, setTiers] = useState([]);
    const [subscriptionTrends, setSubscriptionTrends] = useState({ data: [], plans: [] });
    const [revenueGrowth, setRevenueGrowth] = useState([]);
    const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
    const [filterOptions, setFilterOptions] = useState({ plans: [], currencies: [], paymentMethods: [], lifecycleStatuses: [] });
    const [referenceOptions, setReferenceOptions] = useState({ companies: [], packages: [] });
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [selectedRows, setSelectedRows] = useState({});
    const [selectedItem, setSelectedItem] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [actionLoading, setActionLoading] = useState("");
    const [renewOpen, setRenewOpen] = useState(false);
    const [cancelOpen, setCancelOpen] = useState(false);
    const [showMoreFilters, setShowMoreFilters] = useState(false);
    const requestSequence = useRef(0);

    const queryParams = useMemo(() => {
        const params = { page, limit: rowsPerPage };
        if (search.trim()) params.search = search.trim();
        if (statusFilter !== "all") params.status = statusFilter;
        if (lifecycleFilter !== "all") params.lifecycleStatus = lifecycleFilter;
        if (planFilter !== "all") params.plan = planFilter;
        if (currencyFilter !== "all") params.currency = currencyFilter;
        if (paymentMethodFilter !== "all") params.paymentMethod = paymentMethodFilter;
        if (startDate) params.startDate = toDateParam(startDate);
        if (endDate) params.endDate = toDateParam(endDate);
        return params;
    }, [page, rowsPerPage, search, statusFilter, lifecycleFilter, planFilter, currencyFilter, paymentMethodFilter, startDate, endDate]);

    const loadSubscriptions = useCallback(async (overrides = {}) => {
        const requestId = ++requestSequence.current;
        try {
            setLoading(true);
            const data = await getSuperAdminSubscriptions({ ...queryParams, ...overrides });
            if (requestId !== requestSequence.current) return;

            const nextPagination = data?.pagination || { total: 0, page, limit: rowsPerPage, totalPages: 1 };
            const nextTotalPages = Math.max(1, Number(nextPagination.totalPages || 1));
            if (page > nextTotalPages) {
                setPage(nextTotalPages);
                return;
            }

            setRows(data?.subscriptions || []);
            setSummary(data?.summary || {});
            setTiers(data?.tiers || []);
            setSubscriptionTrends(data?.subscriptionTrends || { data: [], plans: [] });
            setRevenueGrowth(data?.revenueGrowth || []);
            setPagination(nextPagination);
            setFilterOptions(data?.filterOptions || { plans: [], currencies: [], paymentMethods: [], lifecycleStatuses: [] });
            setReferenceOptions(data?.referenceOptions || { companies: [], packages: [] });
        } catch (error) {
            if (requestId !== requestSequence.current) return;
            console.error("Failed to load super admin subscriptions", error);
            setRows([]);
            appToast.error(error?.response?.data?.message || "Failed to load subscriptions");
        } finally {
            if (requestId === requestSequence.current) setLoading(false);
        }
    }, [queryParams, page, rowsPerPage]);

    useEffect(() => {
        const timer = window.setTimeout(() => loadSubscriptions(), 300);
        return () => {
            window.clearTimeout(timer);
            requestSequence.current += 1;
        };
    }, [loadSubscriptions]);

    useEffect(() => {
        setSelectedRows({});
    }, [search, statusFilter, lifecycleFilter, planFilter, currencyFilter, paymentMethodFilter, startDate, endDate]);

    const totalPages = Math.max(1, Number(pagination.totalPages || 1));
    const currentPage = Math.min(page, totalPages);
    const selectedIds = Object.keys(selectedRows);
    const currentPageIds = rows.map((row) => row.id);
    const allSelectedOnPage = currentPageIds.length > 0 && currentPageIds.every((id) => Boolean(selectedRows[id]));
    const someSelectedOnPage = currentPageIds.some((id) => Boolean(selectedRows[id])) && !allSelectedOnPage;

    const pageItems = useMemo(() => {
        const pages = [];
        if (totalPages <= 7) {
            for (let index = 1; index <= totalPages; index += 1) pages.push(index);
        } else {
            pages.push(1);
            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);
            if (start > 2) pages.push("ellipsis-start");
            for (let index = start; index <= end; index += 1) pages.push(index);
            if (end < totalPages - 1) pages.push("ellipsis-end");
            pages.push(totalPages);
        }
        return pages;
    }, [currentPage, totalPages]);

    const handleToggleAllOnPage = (checked) => {
        setSelectedRows((previous) => {
            const next = { ...previous };
            rows.forEach((row) => {
                if (checked) next[row.id] = row;
                else delete next[row.id];
            });
            return next;
        });
    };

    const handleToggleRow = (row, checked) => {
        setSelectedRows((previous) => {
            const next = { ...previous };
            if (checked) next[row.id] = row;
            else delete next[row.id];
            return next;
        });
    };

    const subscriptionFields = useMemo(
        () => getSubscriptionFields(referenceOptions),
        [referenceOptions]
    );
    const editSubscriptionFields = useMemo(() => {
        const lockedCurrentFields = new Set(["companyId", "packageId", "status", "billingCycle", "purchaseDate"]);
        return subscriptionFields.map((field) => {
            if (!selectedItem?.isCurrent || !lockedCurrentFields.has(field.name)) return field;
            return {
                ...field,
                disabled: true,
                helperText: "Use Renew or create a new subscription to change current plan terms.",
            };
        });
    }, [selectedItem, subscriptionFields]);

    const handleSaveSubscription = async (payload, mode) => {
        const requestPayload = {
            transactionNo: payload?.transactionNo || "",
            companyId: String(payload?.companyId || "").trim(),
            packageId: String(payload?.packageId || "").trim(),
            paymentMethod: payload?.paymentMethod || "Card",
            amount: Number(payload?.amount || 0),
            currency: payload?.currency || "USD",
            status: payload?.status || "Paid",
            billingCycle: payload?.billingCycle || "Monthly",
            autoRenew: payload?.autoRenew === true || payload?.autoRenew === "true",
            purchaseDate: payload?.purchaseDate || null,
            expiryDate: payload?.expiryDate || null,
            note: payload?.note || "",
            activateNow: mode === "add" && String(payload?.status || "Paid").toLowerCase() === "paid",
        };

        if (!requestPayload.companyId || !requestPayload.packageId) {
            appToast.error("Company and package are required");
            return;
        }

        try {
            if (mode === "add") {
                await createSuperAdminTransaction(requestPayload);
                setAddOpen(false);
                appToast.success("Subscription created successfully");
            } else {
                await updateSuperAdminTransaction(selectedItem.id, requestPayload);
                setEditOpen(false);
                appToast.success("Subscription updated successfully");
            }
            await loadSubscriptions();
        } catch (error) {
            console.error("Subscription save failed", error);
            appToast.error(error?.response?.data?.message || "Failed to save subscription");
        }
    };

    const handleActivateSubscription = async (row) => {
        if (!window.confirm(`Activate ${row.subscription} for ${row.company}?`)) return;
        try {
            setActionLoading(`activate:${row.id}`);
            await activateSuperAdminSubscription(row.id);
            appToast.success("Subscription activated successfully");
            await loadSubscriptions();
        } catch (error) {
            console.error("Subscription activation failed", error);
            appToast.error(error?.response?.data?.message || "Failed to activate subscription");
        } finally {
            setActionLoading("");
        }
    };

    const handleRenewSubscription = async (payload) => {
        if (!selectedItem?.id) return;
        try {
            setActionLoading(`renew:${selectedItem.id}`);
            await renewSuperAdminSubscription(selectedItem.id, {
                transactionNo: payload?.transactionNo || "",
                paymentMethod: payload?.paymentMethod || selectedItem.paymentMethod || "Card",
                amount: Number(payload?.amount ?? selectedItem.price ?? 0),
                currency: payload?.currency || selectedItem.currency || "USD",
                status: "Paid",
                billingCycle: payload?.billingCycle || selectedItem.billingCycle || selectedItem.billing || "Monthly",
                autoRenew: payload?.autoRenew === true || payload?.autoRenew === "true",
                expiryDate: payload?.expiryDate || null,
                note: payload?.note || "",
            });
            setRenewOpen(false);
            appToast.success("Subscription renewed successfully");
            await loadSubscriptions();
        } catch (error) {
            console.error("Subscription renewal failed", error);
            appToast.error(error?.response?.data?.message || "Failed to renew subscription");
        } finally {
            setActionLoading("");
        }
    };

    const handleCancelSubscription = async (payload) => {
        if (!selectedItem?.id) return;
        const immediate = payload?.immediate === true || payload?.immediate === "true";
        const confirmation = immediate
            ? "Immediately cancel this subscription and revoke all tenant sessions?"
            : "Cancel this subscription at the end of its current period?";
        if (!window.confirm(confirmation)) return;
        try {
            setActionLoading(`cancel:${selectedItem.id}`);
            await cancelSuperAdminSubscription(selectedItem.id, { immediate });
            setCancelOpen(false);
            appToast.success(immediate ? "Subscription cancelled immediately" : "Cancellation scheduled");
            await loadSubscriptions();
        } catch (error) {
            console.error("Subscription cancellation failed", error);
            appToast.error(error?.response?.data?.message || "Failed to cancel subscription");
        } finally {
            setActionLoading("");
        }
    };

    const handleReconcileSubscriptions = async () => {
        try {
            setActionLoading("reconcile");
            const result = await reconcileSuperAdminSubscriptions();
            const reconciliation = result?.summary || {};
            appToast.success(`${reconciliation.reviewed || 0} subscription(s) reconciled`);
            await loadSubscriptions();
        } catch (error) {
            console.error("Subscription reconciliation failed", error);
            appToast.error(error?.response?.data?.message || "Failed to reconcile subscriptions");
        } finally {
            setActionLoading("");
        }
    };

    const handleDeleteSubscription = async (row) => {
        if (!window.confirm("Delete this subscription?")) return;
        try {
            setDeletingId(row.id);
            await deleteSuperAdminTransaction(row.id);
            setSelectedRows((previous) => {
                const next = { ...previous };
                delete next[row.id];
                return next;
            });
            appToast.success("Subscription deleted successfully");
            await loadSubscriptions();
        } catch (error) {
            console.error("Subscription delete failed", error);
            appToast.error(error?.response?.data?.message || "Failed to delete subscription");
        } finally {
            setDeletingId(null);
        }
    };

    const handleExport = async (type = "csv") => {
        try {
            setExporting(true);
            const rowsToExport = selectedIds.length
                ? Object.values(selectedRows)
                : await fetchAllSuperAdminRows({
                    getList: getSuperAdminSubscriptions,
                    params: { ...queryParams, page: undefined, limit: undefined },
                    dataKey: "subscriptions",
                });

            if (!rowsToExport.length) {
                appToast.warning("No subscriptions available for export");
                return;
            }

            await exportSuperAdminRows({
                rows: rowsToExport,
                columns: subscriptionExportColumns,
                fileName: "subscriptions",
                title: "Subscriptions",
                type,
            });
            appToast.success(`${selectedIds.length ? "Selected" : "Filtered"} subscriptions exported`);
        } catch (error) {
            console.error("Subscription export failed", error);
            appToast.error(error?.message || "Failed to export subscriptions");
        } finally {
            setExporting(false);
        }
    };

    const resetFilters = () => {
        setSearch("");
        setStatusFilter("all");
        setLifecycleFilter("all");
        setPlanFilter("all");
        setCurrencyFilter("all");
        setPaymentMethodFilter("all");
        setDateRange([null, null]);
        setPage(1);
    };

    const hasFilters = Boolean(
        search.trim()
        || statusFilter !== "all"
        || lifecycleFilter !== "all"
        || planFilter !== "all"
        || currencyFilter !== "all"
        || paymentMethodFilter !== "all"
        || startDate
        || endDate
    );

    return (
        <div className="space-y-6">
            <div className="w-full">
                <ProductsDate
                    startDate={startDate}
                    endDate={endDate}
                    onChange={(dates) => {
                        setDateRange(dates);
                        setPage(1);
                    }}
                    placeholder="Filter by purchase date"
                />
            </div>

            <div className="flex-1">
                <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">Subscriptions Management</h1>
                <span className="text-slate-500">Monitor and control all subscription plans</span>
            </div>

            <StatView summary={summary} />
            <PreSubView tiers={tiers} />

            <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
                <SubscriptionTrendsCard data={subscriptionTrends.data} plans={subscriptionTrends.plans} />
                <RevenueGrowthCard data={revenueGrowth} currencyCode={summary.currency} />
            </div>

            <div className="rounded-md border bg-white p-3 dark:bg-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-[260px] flex-1 flex-wrap items-center gap-2">
                        <div className="relative w-full max-w-sm">
                            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Search company, plan, transaction or payment"
                                className="pl-8 dark:bg-slate-900"
                                value={search}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setPage(1);
                                }}
                            />
                        </div>

                        <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}>
                            <SelectTrigger className="w-38 dark:bg-slate-900"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                {["Paid", "Pending", "Failed", "Refunded"].map((item) => (
                                    <SelectItem key={item} value={item}>{item}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={lifecycleFilter} onValueChange={(value) => { setLifecycleFilter(value); setPage(1); }}>
                            <SelectTrigger className="w-40 dark:bg-slate-900"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Lifecycle</SelectItem>
                                {(filterOptions.lifecycleStatuses || ["Active", "Grace", "Expired", "Renewal Due", "Pending", "Cancelled"]).map((item) => (
                                    <SelectItem key={item} value={item}>{item}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Select value={planFilter} onValueChange={(value) => { setPlanFilter(value); setPage(1); }}>
                            <SelectTrigger className="w-38 dark:bg-slate-900"><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Plans</SelectItem>
                                {(filterOptions.plans || []).map((plan) => (
                                    <SelectItem key={plan} value={plan}>{plan}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            size="sm"
                            variant="outline"
                            className="gap-2 dark:bg-slate-900"
                            onClick={handleReconcileSubscriptions}
                            disabled={actionLoading === "reconcile"}
                        >
                            {actionLoading === "reconcile" ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                            Reconcile
                        </Button>

                        <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" onClick={() => setShowMoreFilters((previous) => !previous)}>
                            <Filter className="h-4 w-4" />
                            Filters
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" disabled={exporting}>
                                    {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                                    {selectedIds.length ? `Export (${selectedIds.length})` : "Export"}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuItem onClick={() => handleExport("csv")}>CSV</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExport("excel")}>Excel</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExport("pdf")}>PDF</DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <ButtonComponent
                            title="Add Subscription"
                            isVisible={true}
                            onClick={() => {
                                if (!referenceOptions.companies.length || !referenceOptions.packages.length) {
                                    appToast.error("Create at least one company and package before adding a subscription");
                                    return;
                                }
                                setSelectedItem(null);
                                setAddOpen(true);
                            }}
                            disabled={loading || !referenceOptions.companies.length || !referenceOptions.packages.length}
                            className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
                            icon={<Plus size={16} />}
                        />
                    </div>
                </div>

                {showMoreFilters && (
                    <div className="mt-3 flex flex-wrap items-end gap-3 rounded-md border border-dashed p-3">
                        <div className="min-w-44">
                            <label className="mb-1 block text-xs text-muted-foreground">Currency</label>
                            <Select value={currencyFilter} onValueChange={(value) => { setCurrencyFilter(value); setPage(1); }}>
                                <SelectTrigger className="dark:bg-slate-900"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Currencies</SelectItem>
                                    {(filterOptions.currencies || []).map((item) => (
                                        <SelectItem key={item} value={item}>{item}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="min-w-48">
                            <label className="mb-1 block text-xs text-muted-foreground">Payment Method</label>
                            <Select value={paymentMethodFilter} onValueChange={(value) => { setPaymentMethodFilter(value); setPage(1); }}>
                                <SelectTrigger className="dark:bg-slate-900"><SelectValue /></SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Payment Methods</SelectItem>
                                    {(filterOptions.paymentMethods || []).map((item) => (
                                        <SelectItem key={item} value={item}>{item}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <Button size="sm" variant="outline" className="gap-2" onClick={resetFilters} disabled={!hasFilters}>
                            <X className="h-4 w-4" /> Clear Filters
                        </Button>
                    </div>
                )}
            </div>

            <div className="overflow-hidden rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-slate-200 dark:bg-slate-800">
                            <TableHead className="w-10">
                                <Checkbox
                                    aria-label="Select all subscriptions on this page"
                                    checked={allSelectedOnPage ? true : someSelectedOnPage ? "indeterminate" : false}
                                    onCheckedChange={handleToggleAllOnPage}
                                />
                            </TableHead>
                            <TableHead>Company</TableHead>
                            <TableHead className="text-center">Plan</TableHead>
                            <TableHead>Price</TableHead>
                            <TableHead>Billing</TableHead>
                            <TableHead className="text-center">Payment</TableHead>
                            <TableHead className="text-center">Lifecycle</TableHead>
                            <TableHead className="text-center">Payment Method</TableHead>
                            <TableHead>Start Date</TableHead>
                            <TableHead>Renewal Date</TableHead>
                            <TableHead>Auto Renew</TableHead>
                            <TableHead className="w-15 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={12} className="h-24 text-center">
                                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                                        <Loader2 className="h-4 w-4 animate-spin" /> Loading subscriptions...
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : rows.length === 0 ? (
                            <TableRow>
                                <TableCell colSpan={12} className="h-24 text-center text-muted-foreground">No subscriptions found</TableCell>
                            </TableRow>
                        ) : (
                            rows.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell>
                                        <Checkbox
                                            aria-label={`Select ${row.company || row.id}`}
                                            checked={Boolean(selectedRows[row.id])}
                                            onCheckedChange={(checked) => handleToggleRow(row, checked)}
                                        />
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="inline-flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-blue-500 to-purple-600 shadow">
                                                <Building2 className="h-5 w-5 text-white" />
                                            </div>
                                            <span className="font-medium">{row.company}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <span className="inline-flex min-w-20 justify-center rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-600">
                                            {row.subscription}
                                        </span>
                                    </TableCell>
                                    <TableCell>{currency(row.price, row.currency)}</TableCell>
                                    <TableCell>{row.billing}</TableCell>
                                    <TableCell className="text-center">
                                        <span className={`inline-flex min-w-20 justify-center rounded-full px-3 py-1 text-xs font-medium ${
                                            row.status === "Paid" || row.status === "Active"
                                                ? "bg-emerald-100 text-emerald-600"
                                                : row.status === "Pending"
                                                    ? "bg-orange-100 text-orange-600"
                                                    : "bg-red-100 text-red-600"
                                        }`}>
                                            {row.status}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-center">
                                        <span className={`inline-flex min-w-24 justify-center rounded-full px-3 py-1 text-xs font-medium ${lifecycleClass(row.lifecycleStatus)}`}>
                                            {row.lifecycleStatus || "Pending"}{row.isCurrent ? " • Current" : ""}
                                        </span>
                                    </TableCell>
                                    <TableCell className="text-center">{row.paymentMethod}</TableCell>
                                    <TableCell>{row.startDate}</TableCell>
                                    <TableCell>{row.renewalDate}</TableCell>
                                    <TableCell>{row.autoRenew}</TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setViewOpen(true); }}>
                                                    <Eye className="h-4 w-4" /> View
                                                </DropdownMenuItem>
                                                {row.canActivate && (
                                                    <DropdownMenuItem className="gap-2" onClick={() => handleActivateSubscription(row)} disabled={Boolean(actionLoading)}>
                                                        <RotateCcw className="h-4 w-4" /> Activate
                                                    </DropdownMenuItem>
                                                )}
                                                {row.canRenew && (
                                                    <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setRenewOpen(true); }} disabled={Boolean(actionLoading)}>
                                                        <RefreshCw className="h-4 w-4" /> Renew
                                                    </DropdownMenuItem>
                                                )}
                                                {row.isCurrent && ["Active", "Grace"].includes(row.lifecycleStatus) && (
                                                    <DropdownMenuItem className="gap-2 text-orange-700" onClick={() => { setSelectedItem(row); setCancelOpen(true); }} disabled={Boolean(actionLoading)}>
                                                        <Ban className="h-4 w-4" /> Cancel
                                                    </DropdownMenuItem>
                                                )}
                                                <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setEditOpen(true); }}>
                                                    <Edit className="h-4 w-4" /> Edit
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    className="gap-2 text-destructive"
                                                    onClick={() => handleDeleteSubscription(row)}
                                                    disabled={deletingId === row.id || row.isCurrent}
                                                >
                                                    <Trash2 className="h-4 w-4" /> {row.isCurrent ? "Current plan" : deletingId === row.id ? "Deleting..." : "Delete"}
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span>Rows per page:</span>
                    <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
                        <SelectTrigger className="h-8 w-[72px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            {[10, 25, 50, 100].map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <span>{pagination.total || 0} total</span>
                </div>

                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" disabled={currentPage === 1} onClick={() => setPage((previous) => Math.max(1, previous - 1))}>Prev</Button>
                    {pageItems.map((item, index) => typeof item === "number" ? (
                        <Button
                            key={`${item}-${index}`}
                            className={item === currentPage ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white dark:bg-slate-700 dark:text-white hover:bg-blue-700 hover:text-white"}
                            size="sm"
                            onClick={() => setPage(item)}
                        >
                            {item}
                        </Button>
                    ) : (
                        <Button key={`${item}-${index}`} variant="ghost" size="sm" disabled>...</Button>
                    ))}
                    <Button variant="ghost" size="sm" disabled={currentPage === totalPages} onClick={() => setPage((previous) => Math.min(totalPages, previous + 1))}>Next</Button>
                </div>
            </div>

            <Footer />

            <DynamicViewModal
                open={viewOpen}
                onOpenChange={setViewOpen}
                title="Subscription details"
                description="Quick view of selected subscription."
                data={selectedItem}
                fields={subscriptionViewFields}
            />

            <DynamicFormModal
                open={addOpen}
                onOpenChange={setAddOpen}
                title="Add Subscription"
                description="Create a new subscription purchase record."
                initialData={emptySubscription}
                fields={subscriptionFields}
                onSubmit={(payload) => handleSaveSubscription(payload, "add")}
            />

            <DynamicFormModal
                open={editOpen}
                onOpenChange={setEditOpen}
                title="Edit Subscription"
                description="Update selected subscription information."
                initialData={mapSubscriptionInitialData(selectedItem)}
                fields={editSubscriptionFields}
                onSubmit={(payload) => handleSaveSubscription(payload, "edit")}
            />

            <DynamicFormModal
                open={renewOpen}
                onOpenChange={setRenewOpen}
                title="Renew Subscription"
                description="Record a paid renewal and activate the next subscription period."
                initialData={{
                    transactionNo: "",
                    paymentMethod: selectedItem?.paymentMethod === "-" ? "Card" : selectedItem?.paymentMethod || "Card",
                    amount: selectedItem?.price || 0,
                    currency: selectedItem?.currency || "USD",
                    billingCycle: selectedItem?.billingCycle || selectedItem?.billing || "Monthly",
                    autoRenew: selectedItem?.autoRenewEnabled ? "true" : "false",
                    expiryDate: "",
                    note: "",
                }}
                fields={renewalFields}
                onSubmit={handleRenewSubscription}
            />

            <DynamicFormModal
                open={cancelOpen}
                onOpenChange={setCancelOpen}
                title="Cancel Subscription"
                description="Schedule cancellation or immediately revoke company subscription access."
                initialData={{ immediate: "false" }}
                fields={cancellationFields}
                onSubmit={handleCancelSubscription}
            />
        </div>
    );
};

export default Subscriptions;
