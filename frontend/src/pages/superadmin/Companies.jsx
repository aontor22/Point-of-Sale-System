import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import DynamicFormModal from "@/components/common/DynamicFormModal";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import CompanyProvisioningModal from "@/components/ui/superAdmin/Company/CompanyProvisioningModal";
import CompanyLifecycleModal from "@/components/ui/superAdmin/Company/CompanyLifecycleModal";
import Footer from "@/components/ui/Footer";
import ProductsDate from "@/components/ui/ProductsDate";
import StatView from "@/components/view/companyStatView";
import { appToast } from "@/components/ui/AppToast";
import {
    createSuperAdminCompany,
    deleteSuperAdminCompany,
    getSuperAdminCompanies,
    resetSuperAdminCompanyOwnerPassword,
    transferSuperAdminCompanyOwnership,
    updateSuperAdminCompany,
    updateSuperAdminCompanyLifecycle,
} from "@/services/superAdminService";
import {
    exportSuperAdminRows,
    fetchAllSuperAdminRows,
} from "@/utils/superAdminExport";

import {
    MoreHorizontal,
    Filter,
    Download,
    Search,
    Loader2,
    Edit,
    Eye,
    Plus,
    Building2,
    Users,
    DollarSign,
    X,
    Archive,
    KeyRound,
    PauseCircle,
    PlayCircle,
    UserRoundCog,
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

const companyDetailsFields = [
    { name: "name", label: "Company Name", required: true },
    { name: "email", label: "Company Email", type: "email", autoComplete: "organization-email" },
    { name: "phone", label: "Company Phone", type: "tel", autoComplete: "tel" },
    { name: "domain", label: "Domain", placeholder: "example.com" },
    { name: "address", label: "Address", autoComplete: "street-address" },
];

const companyStatusField = {
    name: "status",
    label: "Initial Status",
    type: "select",
    options: [
        { label: "Active", value: "Active" },
        { label: "Suspended", value: "Suspended" },
    ],
};

const companyOwnerFields = [
    { name: "ownerName", label: "Owner / Admin Full Name", required: true, autoComplete: "name" },
    { name: "ownerEmail", label: "Owner Login Email", type: "email", required: true, autoComplete: "username" },
    { name: "ownerPhone", label: "Owner Phone", type: "tel", autoComplete: "tel" },
];

const companyCreateFields = [
    ...companyDetailsFields,
    companyStatusField,
    ...companyOwnerFields,
    {
        name: "ownerPassword",
        label: "Temporary Password",
        type: "password",
        autoComplete: "new-password",
        helperText: "Leave blank to generate a secure temporary password.",
    },
];

const companyEditFields = [
    ...companyDetailsFields,
    ...companyOwnerFields,
    {
        name: "ownerPassword",
        label: "Reset Owner Password",
        type: "password",
        autoComplete: "new-password",
        helperText: "Leave blank to keep the current password. Lifecycle actions are managed separately so session revocation is always enforced.",
    },
];

const ownerPasswordResetFields = [
    {
        name: "ownerPassword",
        label: "New Temporary Password",
        type: "password",
        autoComplete: "new-password",
        helperText: "Leave blank to generate a secure temporary password. All current owner sessions will be revoked.",
    },
];

const ownershipTransferFields = [
    {
        name: "newOwnerEmail",
        label: "New Owner Login Email",
        type: "email",
        required: true,
        autoComplete: "username",
        helperText: "An existing active user in this company will be promoted. For a new user, also provide the full name.",
    },
    { name: "newOwnerName", label: "New Owner Full Name", autoComplete: "name" },
    { name: "newOwnerPhone", label: "New Owner Phone", type: "tel", autoComplete: "tel" },
    {
        name: "newOwnerPassword",
        label: "Temporary Password",
        type: "password",
        autoComplete: "new-password",
        helperText: "Optional for an existing user. Leave blank to generate one when creating a new owner account.",
    },
];

const companyViewFields = [
    { key: "company", label: "Company" },
    { key: "email", label: "Email" },
    { key: "phone", label: "Phone" },
    { key: "owner", label: "Owner" },
    { key: "ownerEmail", label: "Owner Login Email" },
    { key: "ownerUserNo", label: "Owner User No" },
    { key: "ownerStatus", label: "Owner Status" },
    { key: "domain", label: "Domain" },
    { key: "subscription", label: "Subscription" },
    { key: "status", label: "Status" },
    { key: "users", label: "Users" },
    { key: "revenue", label: "Revenue", render: (value) => `$ ${Number(value || 0).toLocaleString()}` },
    { key: "registered", label: "Registered" },
    { key: "expiry", label: "Expiry" },
    { key: "address", label: "Address" },
];

const companyExportColumns = [
    { key: "company", label: "Company" },
    { key: "email", label: "Email" },
    { key: "owner", label: "Owner" },
    { key: "ownerEmail", label: "Owner Login Email" },
    { key: "ownerUserNo", label: "Owner User No" },
    { key: "ownerStatus", label: "Owner Status" },
    { key: "domain", label: "Domain" },
    { key: "subscription", label: "Subscription" },
    { key: "status", label: "Status" },
    { key: "users", label: "Users" },
    { key: "revenue", label: "Revenue" },
    { key: "registered", label: "Registered" },
    { key: "expiry", label: "Expiry" },
];

const emptyCompany = {
    name: "",
    email: "",
    phone: "",
    domain: "",
    address: "",
    status: "Active",
    ownerName: "",
    ownerEmail: "",
    ownerPhone: "",
    ownerPassword: "",
};

const mapCompanyInitialData = (row) => ({
    name: row?.name || row?.company || "",
    email: row?.companyEmail || "",
    phone: row?.phone || "",
    domain: row?.domain === "-" ? "" : row?.domain || "",
    address: row?.address || "",
    status: row?.status || "Active",
    ownerName: row?.ownerProvisioned ? row?.owner || "" : "",
    ownerEmail: row?.ownerEmail || "",
    ownerPhone: row?.ownerPhone || "",
    ownerPassword: "",
});

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const Companies = () => {
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [planFilter, setPlanFilter] = useState("all");
    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;
    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [rows, setRows] = useState([]);
    const [summary, setSummary] = useState({});
    const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
    const [filterOptions, setFilterOptions] = useState({ plans: [] });
    const [loading, setLoading] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [selectedRows, setSelectedRows] = useState({});
    const [selectedItem, setSelectedItem] = useState(null);
    const [viewOpen, setViewOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [showMoreFilters, setShowMoreFilters] = useState(false);
    const [provisioningDetails, setProvisioningDetails] = useState(null);
    const [lifecycleDialog, setLifecycleDialog] = useState({ open: false, action: "suspend", company: null });
    const [lifecycleLoading, setLifecycleLoading] = useState(false);
    const [resetPasswordOpen, setResetPasswordOpen] = useState(false);
    const [transferOwnerOpen, setTransferOwnerOpen] = useState(false);
    const requestSequence = useRef(0);

    const queryParams = useMemo(() => {
        const params = { page, limit: rowsPerPage };
        if (search.trim()) params.search = search.trim();
        if (statusFilter !== "all") params.status = statusFilter;
        if (planFilter !== "all") params.plan = planFilter;
        if (startDate) params.startDate = toDateParam(startDate);
        if (endDate) params.endDate = toDateParam(endDate);
        return params;
    }, [page, rowsPerPage, search, statusFilter, planFilter, startDate, endDate]);

    const loadCompanies = useCallback(async (overrides = {}) => {
        const requestId = ++requestSequence.current;
        try {
            setLoading(true);
            const data = await getSuperAdminCompanies({ ...queryParams, ...overrides });
            if (requestId !== requestSequence.current) return;

            const nextPagination = data?.pagination || { total: 0, page, limit: rowsPerPage, totalPages: 1 };
            const nextTotalPages = Math.max(1, Number(nextPagination.totalPages || 1));
            if (page > nextTotalPages) {
                setPage(nextTotalPages);
                return;
            }

            setRows(data?.companies || []);
            setSummary(data?.summary || {});
            setPagination(nextPagination);
            setFilterOptions(data?.filterOptions || { plans: [] });
        } catch (error) {
            if (requestId !== requestSequence.current) return;
            const responseData = error?.response?.data || {};
            const errorMessage = responseData.message || "Failed to load companies";
            const errorCode = responseData.code ? ` (${responseData.code})` : "";
            console.error("Failed to load super admin companies", {
                error,
                code: responseData.code || null,
                diagnostics: responseData.data || null,
            });
            setRows([]);
            appToast.error(`${errorMessage}${errorCode}`);
        } finally {
            if (requestId === requestSequence.current) setLoading(false);
        }
    }, [queryParams, page, rowsPerPage]);

    useEffect(() => {
        const timer = window.setTimeout(() => loadCompanies(), 300);
        return () => {
            window.clearTimeout(timer);
            requestSequence.current += 1;
        };
    }, [loadCompanies]);

    useEffect(() => {
        setSelectedRows({});
    }, [search, statusFilter, planFilter, startDate, endDate]);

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

    const handleSaveCompany = async (payload, mode) => {
        const requestPayload = {
            ...payload,
            name: String(payload?.name || "").trim(),
            email: String(payload?.email || "").trim(),
            phone: String(payload?.phone || "").trim(),
            domain: String(payload?.domain || "").trim(),
            address: String(payload?.address || "").trim(),
            ownerName: String(payload?.ownerName || "").trim(),
            ownerEmail: String(payload?.ownerEmail || "").trim().toLowerCase(),
            ownerPhone: String(payload?.ownerPhone || "").trim(),
            ownerPassword: String(payload?.ownerPassword || ""),
        };

        if (mode === "edit") {
            delete requestPayload.status;
        }

        if (!requestPayload.name) {
            appToast.error("Company name is required");
            return;
        }
        if (!requestPayload.ownerName) {
            appToast.error("Owner full name is required");
            return;
        }
        if (!EMAIL_PATTERN.test(requestPayload.ownerEmail)) {
            appToast.error("A valid owner login email is required");
            return;
        }
        if (requestPayload.email && !EMAIL_PATTERN.test(requestPayload.email)) {
            appToast.error("Company email must be valid");
            return;
        }

        if (mode === "edit" && selectedItem?.ownerProvisioned) {
            const initialOwner = mapCompanyInitialData(selectedItem);
            const ownerChanged =
                requestPayload.ownerName !== initialOwner.ownerName ||
                requestPayload.ownerEmail !== initialOwner.ownerEmail ||
                requestPayload.ownerPhone !== initialOwner.ownerPhone ||
                Boolean(requestPayload.ownerPassword);

            if (!ownerChanged) {
                delete requestPayload.ownerName;
                delete requestPayload.ownerEmail;
                delete requestPayload.ownerPhone;
                delete requestPayload.ownerPassword;
            }
        }

        try {
            const result = mode === "add"
                ? await createSuperAdminCompany(requestPayload)
                : await updateSuperAdminCompany(selectedItem.id, requestPayload);
            const provisioning = result?.provisioning;

            if (mode === "add") {
                setAddOpen(false);
                appToast.success("Company and owner admin created successfully");
            } else {
                setEditOpen(false);
                appToast.success(
                    provisioning
                        ? "Company and owner admin updated successfully"
                        : "Company updated successfully"
                );
            }


            const temporaryPassword = provisioning?.temporaryPassword || requestPayload.ownerPassword || "";
            if (provisioning?.owner && temporaryPassword) {
                setProvisioningDetails({
                    operation: "provisioning",
                    companyName: result?.item?.company || requestPayload.name,
                    owner: provisioning.owner,
                    temporaryPassword,
                    passwordGenerated: Boolean(provisioning.passwordGenerated),
                    sessionRevoked: Boolean(provisioning.sessionRevoked),
                });
            }

            await loadCompanies();
        } catch (error) {
            console.error("Company save failed", error);
            appToast.error(error?.response?.data?.message || "Failed to save company");
        }
    };

    const openLifecycleDialog = (row, action) => {
        setLifecycleDialog({ open: true, action, company: row });
    };

    const handleLifecycleConfirm = async () => {
        const company = lifecycleDialog.company;
        const action = lifecycleDialog.action;
        if (!company?.id || lifecycleLoading) return;

        try {
            setLifecycleLoading(true);
            if (action === "archive") {
                await deleteSuperAdminCompany(company.id);
                setSelectedRows((previous) => {
                    const next = { ...previous };
                    delete next[company.id];
                    return next;
                });
                appToast.success("Company archived successfully");
            } else {
                await updateSuperAdminCompanyLifecycle(company.id, action);
                appToast.success(
                    action === "reactivate"
                        ? "Company reactivated successfully"
                        : "Company suspended successfully"
                );
            }

            setLifecycleDialog({ open: false, action: "suspend", company: null });
            await loadCompanies();
        } catch (error) {
            console.error("Company lifecycle action failed", error);
            appToast.error(error?.response?.data?.message || "Failed to update company lifecycle");
        } finally {
            setLifecycleLoading(false);
        }
    };

    const handleResetOwnerPassword = async (payload) => {
        if (!selectedItem?.id) return;
        try {
            const result = await resetSuperAdminCompanyOwnerPassword(selectedItem.id, {
                ownerPassword: String(payload?.ownerPassword || ""),
            });
            setResetPasswordOpen(false);
            const provisioning = result?.provisioning;
            if (provisioning?.owner) {
                setProvisioningDetails({
                    operation: "password-reset",
                    companyName: selectedItem.company,
                    owner: provisioning.owner,
                    temporaryPassword: provisioning.temporaryPassword || "",
                    passwordGenerated: Boolean(provisioning.passwordGenerated),
                    sessionRevoked: true,
                });
            }
            appToast.success("Owner password reset and sessions revoked");
            await loadCompanies();
        } catch (error) {
            console.error("Owner password reset failed", error);
            appToast.error(error?.response?.data?.message || "Failed to reset owner password");
        }
    };

    const handleTransferOwnership = async (payload) => {
        if (!selectedItem?.id) return;
        const requestPayload = {
            newOwnerEmail: String(payload?.newOwnerEmail || "").trim().toLowerCase(),
            newOwnerName: String(payload?.newOwnerName || "").trim(),
            newOwnerPhone: String(payload?.newOwnerPhone || "").trim(),
            newOwnerPassword: String(payload?.newOwnerPassword || ""),
        };

        if (!EMAIL_PATTERN.test(requestPayload.newOwnerEmail)) {
            appToast.error("A valid new owner login email is required");
            return;
        }
        if (requestPayload.newOwnerEmail === String(selectedItem.ownerEmail || "").toLowerCase()) {
            appToast.error("This user is already the company owner");
            return;
        }

        try {
            const result = await transferSuperAdminCompanyOwnership(selectedItem.id, requestPayload);
            setTransferOwnerOpen(false);
            const provisioning = result?.provisioning;
            if (provisioning?.owner) {
                setProvisioningDetails({
                    operation: "ownership-transfer",
                    companyName: selectedItem.company,
                    owner: provisioning.owner,
                    temporaryPassword: provisioning.temporaryPassword || "",
                    passwordGenerated: Boolean(provisioning.passwordGenerated),
                    sessionRevoked: true,
                });
            }
            appToast.success("Company ownership transferred successfully");
            await loadCompanies();
        } catch (error) {
            console.error("Ownership transfer failed", error);
            appToast.error(error?.response?.data?.message || "Failed to transfer company ownership");
        }
    };

    const handleExport = async (type = "csv") => {
        try {
            setExporting(true);
            const rowsToExport = selectedIds.length
                ? Object.values(selectedRows)
                : await fetchAllSuperAdminRows({
                    getList: getSuperAdminCompanies,
                    params: { ...queryParams, page: undefined, limit: undefined },
                    dataKey: "companies",
                });

            if (!rowsToExport.length) {
                appToast.warning("No companies available for export");
                return;
            }

            await exportSuperAdminRows({
                rows: rowsToExport,
                columns: companyExportColumns,
                fileName: "companies",
                title: "Companies",
                type,
            });
            appToast.success(`${selectedIds.length ? "Selected" : "Filtered"} companies exported`);
        } catch (error) {
            console.error("Company export failed", error);
            appToast.error(error?.message || "Failed to export companies");
        } finally {
            setExporting(false);
        }
    };

    const resetFilters = () => {
        setSearch("");
        setStatusFilter("all");
        setPlanFilter("all");
        setDateRange([null, null]);
        setPage(1);
    };

    const hasFilters = Boolean(search.trim() || statusFilter !== "all" || planFilter !== "all" || startDate || endDate);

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
                    placeholder="Filter by registration date"
                />
            </div>

            <div className="flex-1">
                <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">Companies Management</h1>
                <span className="text-slate-500">Monitor and control all registered companies</span>
            </div>

            <StatView summary={summary} />

            <div className="rounded-md border bg-white p-3 dark:bg-slate-800">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2 sm:min-w-[260px]">
                        <div className="relative w-full max-w-sm">
                            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                placeholder="Search company, owner, email or domain"
                                className="pl-8 dark:bg-slate-900"
                                value={search}
                                onChange={(event) => {
                                    setSearch(event.target.value);
                                    setPage(1);
                                }}
                            />
                        </div>

                        <Select value={statusFilter} onValueChange={(value) => { setStatusFilter(value); setPage(1); }}>
                            <SelectTrigger className="w-full min-w-0 sm:w-40 dark:bg-slate-900"><SelectValue placeholder="Status" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Active">Active</SelectItem>
                                <SelectItem value="Suspended">Suspended</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select value={planFilter} onValueChange={(value) => { setPlanFilter(value); setPage(1); }}>
                            <SelectTrigger className="w-full min-w-0 sm:w-44 dark:bg-slate-900"><SelectValue placeholder="Plan" /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Plans</SelectItem>
                                {(filterOptions.plans || []).map((plan) => <SelectItem key={plan} value={plan}>{plan}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" onClick={() => setShowMoreFilters((value) => !value)}>
                            <Filter className="h-4 w-4" /> Filters
                        </Button>

                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" disabled={exporting}>
                                    {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                                    Export{selectedIds.length ? ` (${selectedIds.length})` : ""}
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-44">
                                <DropdownMenuItem onClick={() => handleExport("csv")}>CSV</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExport("xlsx")}>Excel (.xlsx)</DropdownMenuItem>
                                <DropdownMenuItem onClick={() => handleExport("pdf")}>PDF</DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>

                        <ButtonComponent
                            title="Add Company"
                            onClick={() => { setSelectedItem(null); setAddOpen(true); }}
                            className="gap-2 bg-blue-600 text-white hover:bg-orange-600"
                            icon={<Plus size={16} />}
                        />
                    </div>
                </div>

                {(showMoreFilters || selectedIds.length > 0) && (
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                        <span>
                            {selectedIds.length
                                ? `${selectedIds.length} row(s) selected. Export will use selected rows.`
                                : "Search, status, plan and registration-date filters are applied on the server."}
                        </span>
                        <div className="flex gap-2">
                            {selectedIds.length > 0 && (
                                <Button size="sm" variant="outline" onClick={() => setSelectedRows({})}>
                                    <X className="mr-1 h-4 w-4" /> Clear Selection
                                </Button>
                            )}
                            {hasFilters && <Button size="sm" variant="outline" onClick={resetFilters}>Clear Filters</Button>}
                        </div>
                    </div>
                )}
            </div>

            <div className="overflow-hidden rounded-md border">
                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-200 dark:bg-slate-800">
                                <TableHead className="w-10">
                                    <Checkbox
                                        aria-label="Select all companies on page"
                                        checked={allSelectedOnPage ? true : someSelectedOnPage ? "indeterminate" : false}
                                        onCheckedChange={handleToggleAllOnPage}
                                    />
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
                                <TableRow><TableCell colSpan={11} className="h-24 text-center"><span className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading companies...</span></TableCell></TableRow>
                            ) : rows.length === 0 ? (
                                <TableRow><TableCell colSpan={11} className="h-24 text-center text-muted-foreground">No companies found</TableCell></TableRow>
                            ) : rows.map((row) => (
                                <TableRow key={row.id}>
                                    <TableCell><Checkbox aria-label={`Select ${row.company}`} checked={Boolean(selectedRows[row.id])} onCheckedChange={(checked) => handleToggleRow(row, checked)} /></TableCell>
                                    <TableCell>
                                        <div className="flex items-center gap-3">
                                            <div className="inline-flex size-11 items-center justify-center rounded-xl bg-linear-to-br from-blue-500 to-purple-600 shadow"><Building2 className="h-5 w-5 text-white" /></div>
                                            <div className="flex flex-col"><span className="font-medium">{row.company}</span><span className="text-xs text-muted-foreground">{row.email}</span></div>
                                        </div>
                                    </TableCell>
                                    <TableCell>
                                        <div className="flex flex-col">
                                            <span className="font-medium">{row.owner}</span>
                                            <span className="text-xs text-muted-foreground">{row.ownerEmail || "No owner login"}</span>
                                        </div>
                                    </TableCell>
                                    <TableCell className="font-semibold text-blue-500">{row.domain}</TableCell>
                                    <TableCell><span className="inline-flex min-w-20 justify-center rounded-full bg-slate-200 px-3 py-1 text-xs font-medium text-slate-700">{row.subscription}</span></TableCell>
                                    <TableCell className="text-center"><span className={`inline-flex min-w-20 justify-center rounded-full px-3 py-1 text-xs font-medium ${row.status === "Active" ? "bg-emerald-100 text-emerald-600" : "bg-red-100 text-red-600"}`}>{row.status}</span></TableCell>
                                    <TableCell className="text-center"><span className="inline-flex items-center gap-1"><Users size={14} />{row.users}</span></TableCell>
                                    <TableCell><span className="inline-flex items-center gap-1"><DollarSign size={14} />{Number(row.revenue || 0).toLocaleString()}</span></TableCell>
                                    <TableCell>{row.registered}</TableCell>
                                    <TableCell>{row.expiry}</TableCell>
                                    <TableCell className="text-right">
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                                            <DropdownMenuContent align="end">
                                                <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setViewOpen(true); }}><Eye className="h-4 w-4" /> View</DropdownMenuItem>
                                                <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setEditOpen(true); }}><Edit className="h-4 w-4" /> Edit Details</DropdownMenuItem>
                                                <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setResetPasswordOpen(true); }} disabled={!row.ownerProvisioned}><KeyRound className="h-4 w-4" /> Reset Owner Password</DropdownMenuItem>
                                                <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setTransferOwnerOpen(true); }}><UserRoundCog className="h-4 w-4" /> Transfer Ownership</DropdownMenuItem>
                                                {row.status === "Active" ? (
                                                    <DropdownMenuItem className="gap-2 text-amber-700 focus:text-amber-700" onClick={() => openLifecycleDialog(row, "suspend")}><PauseCircle className="h-4 w-4" /> Suspend Company</DropdownMenuItem>
                                                ) : (
                                                    <DropdownMenuItem className="gap-2 text-emerald-700 focus:text-emerald-700" onClick={() => openLifecycleDialog(row, "reactivate")}><PlayCircle className="h-4 w-4" /> Reactivate Company</DropdownMenuItem>
                                                )}
                                                <DropdownMenuItem className="gap-2 text-destructive" onClick={() => openLifecycleDialog(row, "archive")}><Archive className="h-4 w-4" /> Archive Company</DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center text-sm text-muted-foreground">
                    <span>Rows per page:</span>
                    <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
                        <SelectTrigger className="ml-2 h-8 w-[72px]"><SelectValue /></SelectTrigger>
                        <SelectContent>{[10, 25, 50, 100].map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}</SelectContent>
                    </Select>
                    <span className="ml-3">{Number(pagination.total || 0).toLocaleString()} total</span>
                </div>

                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="sm" disabled={currentPage === 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Prev</Button>
                    {pageItems.map((item, index) => typeof item === "number" ? (
                        <Button key={index} className={item === currentPage ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white"} size="sm" onClick={() => setPage(item)} disabled={loading}>{item}</Button>
                    ) : <Button key={index} variant="ghost" size="sm" disabled>...</Button>)}
                    <Button variant="ghost" size="sm" disabled={currentPage === totalPages || loading} onClick={() => setPage((value) => Math.min(totalPages, value + 1))}>Next</Button>
                </div>
            </div>

            <Footer />

            <DynamicViewModal open={viewOpen} onOpenChange={setViewOpen} title="Company details" description="Quick view of selected company." data={selectedItem} fields={companyViewFields} />
            <DynamicFormModal
                open={addOpen}
                onOpenChange={setAddOpen}
                title="Add Company"
                description="Create the tenant company and its login-ready Admin account in one transaction."
                initialData={emptyCompany}
                fields={companyCreateFields}
                submitLabel="Create Company"
                onSubmit={(payload) => handleSaveCompany(payload, "add")}
            />
            <DynamicFormModal
                open={editOpen}
                onOpenChange={setEditOpen}
                title="Edit Company"
                description="Update company and designated owner details. Use the separate lifecycle actions for suspension or reactivation."
                initialData={mapCompanyInitialData(selectedItem)}
                fields={companyEditFields}
                submitLabel="Update Company"
                onSubmit={(payload) => handleSaveCompany(payload, "edit")}
            />
            <DynamicFormModal
                open={resetPasswordOpen}
                onOpenChange={setResetPasswordOpen}
                title="Reset Owner Password"
                description={`Reset the designated owner password for ${selectedItem?.company || "this company"}. Existing owner sessions will be revoked immediately.`}
                initialData={{ ownerPassword: "" }}
                fields={ownerPasswordResetFields}
                submitLabel="Reset Password"
                onSubmit={handleResetOwnerPassword}
            />
            <DynamicFormModal
                open={transferOwnerOpen}
                onOpenChange={setTransferOwnerOpen}
                title="Transfer Company Ownership"
                description={`Assign a different active company user—or create a new Admin account—as the designated owner of ${selectedItem?.company || "this company"}.`}
                initialData={{ newOwnerEmail: "", newOwnerName: "", newOwnerPhone: "", newOwnerPassword: "" }}
                fields={ownershipTransferFields}
                submitLabel="Transfer Ownership"
                onSubmit={handleTransferOwnership}
            />
            <CompanyLifecycleModal
                open={lifecycleDialog.open}
                onOpenChange={(open) => {
                    if (!open) setLifecycleDialog({ open: false, action: "suspend", company: null });
                }}
                action={lifecycleDialog.action}
                company={lifecycleDialog.company}
                loading={lifecycleLoading}
                onConfirm={handleLifecycleConfirm}
            />
            <CompanyProvisioningModal
                open={Boolean(provisioningDetails)}
                onOpenChange={(open) => { if (!open) setProvisioningDetails(null); }}
                data={provisioningDetails}
            />
        </div>
    );
};

export default Companies;
