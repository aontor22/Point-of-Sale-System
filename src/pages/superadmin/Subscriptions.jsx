import React, { useEffect, useMemo, useState } from "react";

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
    createSuperAdminTransaction,
    deleteSuperAdminTransaction,
    getSuperAdminSubscriptions,
    updateSuperAdminTransaction,
} from "@/services/superAdminService";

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

const dateInputValue = (value) => {
    if (!value || value === "-") return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value).slice(0, 10);
    return date.toISOString().slice(0, 10);
};

const subscriptionFields = [
    { name: "companyName", label: "Company Name", required: true },
    { name: "packageName", label: "Package Name", required: true },
    {
        name: "paymentMethod",
        label: "Payment Method",
        type: "select",
        options: ["Card", "Bank", "Cash", "Bkash", "Nagad", "Stripe", "Paypal"].map((item) => ({ label: item, value: item })),
    },
    { name: "amount", label: "Amount", type: "number", required: true },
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
    { name: "purchaseDate", label: "Start Date", type: "date" },
    { name: "expiryDate", label: "Renewal Date", type: "date" },
    { name: "note", label: "Note" },
];

const subscriptionViewFields = [
    { key: "company", label: "Company" },
    { key: "subscription", label: "Plan" },
    { key: "price", label: "Price", render: (value) => `$${Number(value || 0).toLocaleString()}` },
    { key: "billing", label: "Billing" },
    { key: "status", label: "Status" },
    { key: "paymentMethod", label: "Payment Method" },
    { key: "startDate", label: "Start Date" },
    { key: "renewalDate", label: "Renewal Date" },
    { key: "autoRenew", label: "Auto Renew" },
];

const emptySubscription = {
    companyName: "",
    packageName: "",
    paymentMethod: "Card",
    amount: 0,
    currency: "USD",
    status: "Paid",
    purchaseDate: new Date().toISOString().slice(0, 10),
    expiryDate: "",
    note: "",
};

const mapSubscriptionInitialData = (row) => ({
    transactionNo: row?.transactionNo || "",
    companyName: row?.company || row?.companyName || "",
    packageName: row?.subscription || row?.packageName || "",
    paymentMethod: row?.paymentMethod || "Card",
    amount: row?.price || row?.amount || 0,
    currency: row?.currency || "USD",
    status: row?.status || "Paid",
    purchaseDate: dateInputValue(row?.startDate || row?.purchaseDate),
    expiryDate: dateInputValue(row?.renewalDate || row?.expiryDate),
    note: row?.note || "",
});

const csvEscape = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;

const downloadFile = (content, filename, type) => {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
};

const DashBoard = () => {
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("all");
    const [brand, setBrand] = useState("all");

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({});
    const [tiers, setTiers] = useState([]);
    const [subscriptionTrends, setSubscriptionTrends] = useState({ data: [], plans: [] });
    const [revenueGrowth, setRevenueGrowth] = useState([]);
    const [loading, setLoading] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [showMoreFilters, setShowMoreFilters] = useState(false);

    const loadSubscriptions = async () => {
        try {
            setLoading(true);
            const data = await getSuperAdminSubscriptions();
            setRows(data?.subscriptions || []);
            setSummary(data?.summary || {});
            setTiers(data?.tiers || []);
            setSubscriptionTrends(data?.subscriptionTrends || { data: [], plans: [] });
            setRevenueGrowth(data?.revenueGrowth || []);
        } catch (error) {
            console.error("Failed to load super admin subscriptions", error);
            appToast.error(error?.response?.data?.message || "Failed to load subscriptions");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            if (!isMounted) return;
            await loadSubscriptions();
        };
        load();
        return () => {
            isMounted = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const filtered = rows.filter((r) => {
        const s = search.toLowerCase();
        const matchSearch =
            String(r.company || "").toLowerCase().includes(s) ||
            String(r.subscription || "").toLowerCase().includes(s) ||
            String(r.paymentMethod || "").toLowerCase().includes(s);

        const matchCat = category === "all" || r.status === category;
        const matchBrand = brand === "all" || r.subscription === brand;

        return matchSearch && matchCat && matchBrand;
    });

    const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
    const currentPage = Math.min(page, totalPages);
    const startIndex = (currentPage - 1) * rowsPerPage;
    const paginatedRows = filtered.slice(startIndex, startIndex + rowsPerPage);

    const pageItems = useMemo(() => {
        const pages = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i += 1) pages.push(i);
        } else {
            pages.push(1);
            const start = Math.max(2, currentPage - 1);
            const end = Math.min(totalPages - 1, currentPage + 1);
            if (start > 2) pages.push("ellipsis-start");
            for (let i = start; i <= end; i += 1) pages.push(i);
            if (end < totalPages - 1) pages.push("ellipsis-end");
            pages.push(totalPages);
        }
        return pages;
    }, [currentPage, totalPages]);

    const handleSaveSubscription = async (payload, mode) => {
        const requestPayload = {
            transactionNo: payload?.transactionNo || "",
            companyName: String(payload?.companyName || "").trim(),
            packageName: String(payload?.packageName || "").trim(),
            paymentMethod: payload?.paymentMethod || "Card",
            amount: Number(payload?.amount || 0),
            currency: payload?.currency || "USD",
            status: payload?.status || "Paid",
            purchaseDate: payload?.purchaseDate || null,
            expiryDate: payload?.expiryDate || null,
            note: payload?.note || "",
        };

        if (!requestPayload.companyName || !requestPayload.packageName) {
            appToast.error("Company name and package name are required");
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

    const handleDeleteSubscription = async (row) => {
        if (!window.confirm("Delete this subscription?")) return;
        try {
            setDeletingId(row.id);
            await deleteSuperAdminTransaction(row.id);
            appToast.success("Subscription deleted successfully");
            await loadSubscriptions();
        } catch (error) {
            console.error("Subscription delete failed", error);
            appToast.error(error?.response?.data?.message || "Failed to delete subscription");
        } finally {
            setDeletingId(null);
        }
    };

    const handleExport = (type = "csv") => {
        if (!filtered.length) {
            appToast.warning("No subscriptions available for export");
            return;
        }

        const headers = ["Company", "Plan", "Price", "Billing", "Status", "Payment Method", "Start Date", "Renewal Date", "Auto Renew"];
        const values = filtered.map((item) => [
            item.company,
            item.subscription,
            item.price,
            item.billing,
            item.status,
            item.paymentMethod,
            item.startDate,
            item.renewalDate,
            item.autoRenew,
        ]);

        if (type === "excel") {
            const htmlRows = [headers, ...values]
                .map((row) => `<tr>${row.map((cell) => `<td>${String(cell ?? "")}</td>`).join("")}</tr>`)
                .join("");
            downloadFile(`<table>${htmlRows}</table>`, `subscriptions-${new Date().toISOString().slice(0, 10)}.xls`, "application/vnd.ms-excel");
            return;
        }

        if (type === "pdf") {
            window.print();
            return;
        }

        const csv = [headers.map(csvEscape).join(","), ...values.map((row) => row.map(csvEscape).join(","))].join("\n");
        downloadFile(csv, `subscriptions-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
    };

    const resetFilters = () => {
        setSearch("");
        setCategory("all");
        setBrand("all");
        setPage(1);
    };

    return (
        <div>
            <div className="space-y-6">
                <div className="w-full">
                    <ProductsDate />
                </div>

                <div className="flex-1">
                    <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">
                        Subscriptions Management
                    </h1>
                    <span className="text-slate-500">
                        Monitor and control all subscription plans
                    </span>
                </div>

                <div className="space-y-4">
                    <StatView summary={summary} />
                </div>

                <div className="space-y-4">
                    <PreSubView tiers={tiers} />
                </div>

                <div className="mt-6 grid grid-cols-1 gap-4 xl:grid-cols-2">
                    <SubscriptionTrendsCard data={subscriptionTrends.data} plans={subscriptionTrends.plans} />
                    <RevenueGrowthCard data={revenueGrowth} />
                </div>

                {/* Filters */}
                <div className="rounded-md border bg-white dark:bg-slate-800 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-[260px] flex-1 items-center gap-2">
                            <div className="relative w-full max-w-sm">
                                <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    placeholder="Search companies, subscription"
                                    className="pl-8 dark:bg-slate-900"
                                    value={search}
                                    onChange={(e) => {
                                        setSearch(e.target.value);
                                        setPage(1);
                                    }}
                                />
                            </div>

                            <Select
                                value={category}
                                onValueChange={(val) => {
                                    setCategory(val);
                                    setPage(1);
                                }}
                            >
                                <SelectTrigger className="w-38 dark:bg-slate-900">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Status</SelectItem>
                                    <SelectItem value="Paid">Paid</SelectItem>
                                    <SelectItem value="Pending">Pending</SelectItem>
                                    <SelectItem value="Failed">Failed</SelectItem>
                                    <SelectItem value="Refunded">Refunded</SelectItem>
                                </SelectContent>
                            </Select>

                            <Select
                                value={brand}
                                onValueChange={(val) => {
                                    setBrand(val);
                                    setPage(1);
                                }}
                            >
                                <SelectTrigger className="w-38 dark:bg-slate-900">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Plans</SelectItem>
                                    {Array.from(new Set(rows.map((item) => item.subscription).filter(Boolean))).map((plan) => (
                                        <SelectItem key={plan} value={plan}>{plan}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="flex items-center gap-2">
                            <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" onClick={() => setShowMoreFilters((prev) => !prev)}>
                                <Filter className="h-4 w-4" />
                                Filters
                            </Button>

                            <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                    <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900">
                                        <Download className="h-4 w-4" />
                                        Export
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
                                    setSelectedItem(null);
                                    setAddOpen(true);
                                }}
                                className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
                                icon={<Plus size={16} />}
                            />
                        </div>
                    </div>

                    {showMoreFilters && (
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                            <span>Advanced filters are active. Use search, status and plan filters above.</span>
                            <Button size="sm" variant="outline" onClick={resetFilters}>Clear Filters</Button>
                        </div>
                    )}
                </div>

                {/* Table */}
                <div className="overflow-hidden rounded-md border">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-200 dark:bg-slate-800">
                                <TableHead className="w-10">
                                    <Checkbox aria-label="Select all" />
                                </TableHead>
                                <TableHead>Company</TableHead>
                                <TableHead className="text-center">Plan</TableHead>
                                <TableHead>Price</TableHead>
                                <TableHead>Billing</TableHead>
                                <TableHead className="text-center">Status</TableHead>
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
                                    <TableCell colSpan={11} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading subscriptions...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : paginatedRows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                                        No subscriptions found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedRows.map((r) => (
                                    <TableRow key={r.id}>
                                        <TableCell>
                                            <Checkbox aria-label={`Select ${r.company}`} />
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                <div className="size-10 bg-linear-to-br from-blue-500 to-purple-600 rounded-xl shadow inline-flex justify-center items-center">
                                                    <Building2 className="h-5 w-5 text-white" />
                                                </div>
                                                <span className="font-medium">{r.company}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="text-center">
                                            <span className="inline-flex min-w-20 justify-center rounded-full bg-blue-100 px-3 py-1 text-xs font-medium text-blue-600">
                                                {r.subscription}
                                            </span>
                                        </TableCell>
                                        <TableCell>${Number(r.price || 0).toLocaleString()}</TableCell>
                                        <TableCell>{r.billing}</TableCell>
                                        <TableCell className="text-center">
                                            <span
                                                className={
                                                    "inline-flex min-w-20 justify-center rounded-full px-3 py-1 text-xs font-medium " +
                                                    (r.status === "Paid" || r.status === "Active"
                                                        ? "bg-emerald-100 text-emerald-600"
                                                        : r.status === "Pending"
                                                            ? "bg-orange-100 text-orange-600"
                                                            : "bg-red-100 text-red-600")
                                                }
                                            >
                                                {r.status}
                                            </span>
                                        </TableCell>
                                        <TableCell className="text-center">{r.paymentMethod}</TableCell>
                                        <TableCell>{r.startDate}</TableCell>
                                        <TableCell>{r.renewalDate}</TableCell>
                                        <TableCell>{r.autoRenew}</TableCell>
                                        <TableCell className="text-right">
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="icon" className="h-8 w-8">
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedItem(r);
                                                            setViewOpen(true);
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" /> View
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedItem(r);
                                                            setEditOpen(true);
                                                        }}
                                                    >
                                                        <Edit className="h-4 w-4" /> Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2 text-destructive"
                                                        onClick={() => handleDeleteSubscription(r)}
                                                        disabled={deletingId === r.id}
                                                    >
                                                        <Trash2 className="h-4 w-4" /> {deletingId === r.id ? "Deleting..." : "Delete"}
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

                {/* Pagination */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center text-sm text-muted-foreground">
                        <span>Row per page:</span>
                        <Select
                            value={String(rowsPerPage)}
                            onValueChange={(value) => {
                                const num = Number(value);
                                setRowsPerPage(num);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="ml-2 inline-flex h-8 w-[72px]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="10">10</SelectItem>
                                <SelectItem value="25">25</SelectItem>
                                <SelectItem value="50">50</SelectItem>
                                <SelectItem value="100">100</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={currentPage === 1}
                            onClick={() => setPage((p) => Math.max(1, p - 1))}
                        >
                            Prev
                        </Button>

                        {pageItems.map((item, idx) =>
                            typeof item === "number" ? (
                                <Button
                                    key={idx}
                                    className={
                                        item === currentPage
                                            ? "bg-blue-600 text-white hover:bg-blue-700"
                                            : "bg-white dark:bg-slate-700 dark:text-white hover:bg-blue-700 hover:text-white"
                                    }
                                    size="sm"
                                    onClick={() => setPage(item)}
                                >
                                    {item}
                                </Button>
                            ) : (
                                <Button key={idx} variant="ghost" size="sm" disabled>
                                    ...
                                </Button>
                            )
                        )}

                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={currentPage === totalPages}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                            Next
                        </Button>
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
                    fields={subscriptionFields}
                    onSubmit={(payload) => handleSaveSubscription(payload, "edit")}
                />
            </div>
        </div>
    );
};

export default DashBoard;
