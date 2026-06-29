import React, { useEffect, useMemo, useState } from "react";

import DynamicFormModal from "@/components/common/DynamicFormModal";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import Footer from "@/components/ui/Footer";
import ProductsDate from "@/components/ui/ProductsDate";
import StatView from "@/components/view/companyStatView";
import { appToast } from "@/components/ui/AppToast";
import {
    createSuperAdminCompany,
    deleteSuperAdminCompany,
    getSuperAdminCompanies,
    updateSuperAdminCompany,
} from "@/services/superAdminService";

import {
    MoreHorizontal,
    Filter,
    Download,
    Search,
    Loader2,
    Edit,
    Eye,
    Trash2,
    Plus,
    Building2,
    Users,
    DollarSign,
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

const companyFormFields = [
    { name: "name", label: "Company Name", required: true },
    { name: "email", label: "Email" },
    { name: "phone", label: "Phone" },
    { name: "domain", label: "Domain" },
    { name: "address", label: "Address" },
    {
        name: "status",
        label: "Status",
        type: "select",
        options: [
            { label: "Active", value: "Active" },
            { label: "Suspended", value: "Suspended" },
        ],
    },
];

const companyViewFields = [
    { key: "company", label: "Company" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "owner", label: "Owner" },
    { key: "domain", label: "Domain" },
    { key: "subscription", label: "Subscription" },
    { key: "status", label: "Status" },
    { key: "users", label: "Users" },
    { key: "revenue", label: "Revenue", render: (value) => `$ ${Number(value || 0).toLocaleString()}` },
    { key: "registered", label: "Registered" },
    { key: "expiry", label: "Expiry" },
    { key: "address", label: "Address" },
];

const emptyCompany = {
    name: "",
    email: "",
    phone: "",
    domain: "",
    address: "",
    status: "Active",
};

const mapCompanyInitialData = (row) => ({
    name: row?.name || row?.company || "",
    email: row?.email === "-" ? "" : row?.email || "",
    phone: row?.phone || "",
    domain: row?.domain === "-" ? "" : row?.domain || "",
    address: row?.address || "",
    status: row?.status || "Active",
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

    const [isInventoryReportVisible] = useState(true);
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({});
    const [loading, setLoading] = useState(false);
    const [selectedItem, setSelectedItem] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [showMoreFilters, setShowMoreFilters] = useState(false);

    const loadCompanies = async () => {
        try {
            setLoading(true);
            const data = await getSuperAdminCompanies();
            setRows(data?.companies || []);
            setSummary(data?.summary || {});
        } catch (error) {
            console.error("Failed to load super admin companies", error);
            appToast.error(error?.response?.data?.message || "Failed to load companies");
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        let isMounted = true;
        const load = async () => {
            if (!isMounted) return;
            await loadCompanies();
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
            String(r.owner || "").toLowerCase().includes(s) ||
            String(r.email || "").toLowerCase().includes(s) ||
            String(r.domain || "").toLowerCase().includes(s);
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

    const handleSaveCompany = async (payload, mode) => {
        const requestPayload = {
            ...payload,
            name: String(payload?.name || "").trim(),
        };

        if (!requestPayload.name) {
            appToast.error("Company name is required");
            return;
        }

        try {
            if (mode === "add") {
                await createSuperAdminCompany(requestPayload);
                setAddOpen(false);
                appToast.success("Company created successfully");
            } else {
                await updateSuperAdminCompany(selectedItem.id, requestPayload);
                setEditOpen(false);
                appToast.success("Company updated successfully");
            }
            await loadCompanies();
        } catch (error) {
            console.error("Company save failed", error);
            appToast.error(error?.response?.data?.message || "Failed to save company");
        }
    };

    const handleDeleteCompany = async (row) => {
        if (!window.confirm(`Delete this company?`)) return;
        try {
            setDeletingId(row.id);
            await deleteSuperAdminCompany(row.id);
            appToast.success("Company deleted successfully");
            await loadCompanies();
        } catch (error) {
            console.error("Company delete failed", error);
            appToast.error(error?.response?.data?.message || "Failed to delete company");
        } finally {
            setDeletingId(null);
        }
    };

    const handleExport = (type = "csv") => {
        if (!filtered.length) {
            appToast.warning("No companies available for export");
            return;
        }

        const headers = ["Company", "Email", "Owner", "Domain", "Subscription", "Status", "Users", "Revenue", "Registered", "Expiry"];
        const values = filtered.map((item) => [
            item.company,
            item.email,
            item.owner,
            item.domain,
            item.subscription,
            item.status,
            item.users,
            item.revenue,
            item.registered,
            item.expiry,
        ]);

        if (type === "excel") {
            const htmlRows = [headers, ...values]
                .map((row) => `<tr>${row.map((cell) => `<td>${String(cell ?? "")}</td>`).join("")}</tr>`)
                .join("");
            downloadFile(`<table>${htmlRows}</table>`, `companies-${new Date().toISOString().slice(0, 10)}.xls`, "application/vnd.ms-excel");
            return;
        }

        if (type === "pdf") {
            window.print();
            return;
        }

        const csv = [headers.map(csvEscape).join(","), ...values.map((row) => row.map(csvEscape).join(","))].join("\n");
        downloadFile(csv, `companies-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8");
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
                    <h1 className="text-xl font-semibold dark:text-slate-300 text-slate-800">
                        Companies Management
                    </h1>
                    <span className="text-slate-500">Monitor and control all registered companies</span>
                </div>

                <div className="space-y-4">
                    <StatView summary={summary} />
                </div>

                {/* Filters */}
                <div className="rounded-md border bg-white dark:bg-slate-800 p-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-[260px] flex-1 items-center gap-2">
                            <div className="relative w-full max-w-sm">
                                <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    placeholder="Search companies, owned"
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
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Status</SelectItem>
                                    <SelectItem value="Active">Active</SelectItem>
                                    <SelectItem value="Suspended">Suspended</SelectItem>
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
                                    <SelectValue placeholder="Plan" />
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
                                More Filters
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
                                title="Add Company"
                                isVisible={isInventoryReportVisible}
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
                                <TableHead>Company Info</TableHead>
                                <TableHead>Owner</TableHead>
                                <TableHead>Domain</TableHead>
                                <TableHead>Subscription</TableHead>
                                <TableHead className="text-center">Status</TableHead>
                                <TableHead className="text-center">Users</TableHead>
                                <TableHead>Revenue</TableHead>
                                <TableHead>Registered</TableHead>
                                <TableHead>Expiry</TableHead>
                                <TableHead className="w-15 text-right">Actions</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading companies...
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : paginatedRows.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                                        No companies found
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
                                                <div className="size-11 bg-linear-to-br from-blue-500 to-purple-600 rounded-xl shadow inline-flex justify-center items-center">
                                                    <Building2 className="h-5 w-5 text-white" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className="font-medium">{r.company}</span>
                                                    <span className="text-xs text-muted-foreground">
                                                        {r.email}
                                                    </span>
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell className="font-medium">{r.owner}</TableCell>

                                        <TableCell className="text-blue-500 font-semibold">
                                            {r.domain}
                                        </TableCell>

                                        <TableCell>
                                            <div
                                                className={
                                                    "inline-flex items-center justify-center px-3 py-1 min-w-20 h-7 rounded-full text-xs font-medium " +
                                                    (r.subscription === "Business"
                                                        ? "bg-blue-100 text-blue-600"
                                                        : r.subscription === "Premium"
                                                            ? "bg-purple-100 text-purple-600"
                                                            : "bg-slate-200 text-slate-700")
                                                }
                                            >
                                                {r.subscription}
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <div
                                                className={
                                                    "inline-flex items-center justify-center px-3 py-1 min-w-20 h-7 rounded-full text-xs font-medium " +
                                                    (r.status === "Active"
                                                        ? "bg-emerald-100 text-emerald-600"
                                                        : "bg-red-100 text-red-600")
                                                }
                                            >
                                                {r.status}
                                            </div>
                                        </TableCell>

                                        <TableCell className="text-center">
                                            <div className="flex items-center gap-1 justify-center">
                                                <Users size={14} />
                                                {r.users}
                                            </div>
                                        </TableCell>

                                        <TableCell className="text-center">
                                            <div className="flex items-center gap-1 justify-center">
                                                <DollarSign size={14} />
                                                {Number(r.revenue || 0).toLocaleString()}
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <span className="text-sm">{r.registered}</span>
                                        </TableCell>

                                        <TableCell className="text-right">{r.expiry}</TableCell>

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
                                                        onClick={() => handleDeleteCompany(r)}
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
                    title="Company details"
                    description="Quick view of selected company."
                    data={selectedItem}
                    fields={companyViewFields}
                />

                <DynamicFormModal
                    open={addOpen}
                    onOpenChange={setAddOpen}
                    title="Add Company"
                    description="Create a new company record."
                    initialData={emptyCompany}
                    fields={companyFormFields}
                    onSubmit={(payload) => handleSaveCompany(payload, "add")}
                />

                <DynamicFormModal
                    open={editOpen}
                    onOpenChange={setEditOpen}
                    title="Edit Company"
                    description="Update selected company information."
                    initialData={mapCompanyInitialData(selectedItem)}
                    fields={companyFormFields}
                    onSubmit={(payload) => handleSaveCompany(payload, "edit")}
                />
            </div>
        </div>
    );
};

export default DashBoard;
