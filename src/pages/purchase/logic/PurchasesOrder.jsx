import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";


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
import {
    Edit,
    Eye,
    Loader2,
    MoreHorizontal,
    Plus,
    Search,
    Trash2,
    Upload,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ButtonComponent from "@/components/ui/ChangeButton";
import PurchasesOverview from "@/components/view/PurchasesOrderView";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import ProductsHeader from "@/components/ui/ProductHeader";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";
import {
    createPurchaseOrder,
    deletePurchaseOrder,
    getPurchaseOptions,
    getPurchaseOrders,
    updatePurchaseOrder,
} from "@/services/purchaseService";

const STATUS_OPTIONS = [
    { value: "DRAFT", label: "Draft" },
    { value: "PENDING_APPROVAL", label: "Pending Approval" },
    { value: "APPROVED", label: "Approved" },
    { value: "COMPLETED", label: "Completed" },
    { value: "CANCELLED", label: "Cancelled" },
];

const PRIORITY_OPTIONS = [
    { value: "LOW", label: "Low" },
    { value: "MEDIUM", label: "Medium" },
    { value: "HIGH", label: "High" },
];

const STATUS_LABELS = Object.fromEntries(
    STATUS_OPTIONS.map((item) => [item.value, item.label])
);

const PRIORITY_LABELS = Object.fromEntries(
    PRIORITY_OPTIONS.map((item) => [item.value, item.label])
);

const toInputDate = (value) => {
    if (!value) return "";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "";
    return date.toISOString().slice(0, 10);
};

const toApiDate = (value) => {
    if (!value) return undefined;
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return undefined;
    return date.toISOString().slice(0, 10);
};

const formatDate = (value) => {
    if (!value) return "-";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "-";
    return new Intl.DateTimeFormat("en-GB", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    }).format(date);
};

const getStatusLabel = (value) =>
    STATUS_LABELS[String(value || "").toUpperCase()] ||
    String(value || "-").replaceAll("_", " ");

const getPriorityLabel = (value) =>
    PRIORITY_LABELS[String(value || "").toUpperCase()] ||
    String(value || "-");

const normalizeRow = (row = {}) => {
    const raw = row.raw || {};
    const createdBy =
        row.prCreatedBy?.fullName ||
        row.prCreatedBy?.name ||
        row.prCreatedBy ||
        raw.createdBy?.fullName ||
        raw.createdByName ||
        "-";

    return {
        ...row,
        id: row.id || row.prID,
        prID: row.prID || row.id,
        prCode: row.prCode || raw.orderNo || "-",
        prSupplierId: row.prSupplierId || raw.supplierId || "",
        prSupplier: row.prSupplier || raw.supplier?.name || "-",
        prOrderDate: row.prOrderDate || raw.orderDate || null,
        prExpectedDelivery:
            row.prExpectedDelivery || raw.expectedDelivery || null,
        prTotalItems: Number(row.prTotalItems ?? raw.totalItems ?? 0),
        prTotalAmount: Number(row.prTotalAmount ?? raw.totalAmount ?? 0),
        prPriorityValue: String(
            raw.priority || row.prPriority || "MEDIUM"
        ).toUpperCase(),
        prPriority: getPriorityLabel(raw.priority || row.prPriority),
        prStatusValue: String(
            raw.status || row.prStatus || "DRAFT"
        ).toUpperCase(),
        prStatus: getStatusLabel(raw.status || row.prStatus),
        prCreatedBy: createdBy,
        raw,
    };
};

const getFormData = (row = {}) => ({
    orderNo: row.prCode === "-" ? "" : row.prCode || "",
    supplierId: row.prSupplierId || row.raw?.supplierId || "",
    orderDate: toInputDate(row.prOrderDate || row.raw?.orderDate),
    expectedDelivery: toInputDate(
        row.prExpectedDelivery || row.raw?.expectedDelivery
    ),
    totalItems: Number(row.prTotalItems || 0),
    totalAmount: Number(row.prTotalAmount || 0),
    priority: row.prPriorityValue || "MEDIUM",
    status: row.prStatusValue || "DRAFT",
});

const buildPayload = (data = {}) => ({
    orderNo: String(data.orderNo || "").trim() || undefined,
    supplierId: String(data.supplierId || "").trim() || null,
    orderDate: data.orderDate || undefined,
    expectedDelivery: data.expectedDelivery || null,
    totalItems: Math.max(0, Number(data.totalItems || 0)),
    totalAmount: Math.max(0, Number(data.totalAmount || 0)),
    priority: String(data.priority || "MEDIUM").toUpperCase(),
    status: String(data.status || "DRAFT").toUpperCase(),
});

const makePageList = (currentPage, totalPages) => {
    if (totalPages <= 7) {
        return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    const pages = [1];
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) pages.push("ellipsis-start");
    for (let page = start; page <= end; page += 1) pages.push(page);
    if (end < totalPages - 1) pages.push("ellipsis-end");

    pages.push(totalPages);
    return pages;
};

export default function PurchasesOrder() {
    const { formatMoney } = useCurrency();

    const [rows, setRows] = useState([]);
    const [suppliers, setSuppliers] = useState([]);
    const [summary, setSummary] = useState({
        totalOrders: 0,
        activeOrders: 0,
        draftOrders: 0,
        pendingApproval: 0,
        approvedOrders: 0,
        totalValue: 0,
    });
    const [pagination, setPagination] = useState({
        total: 0,
        page: 1,
        limit: 10,
        totalPages: 1,
    });

    const [search, setSearch] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");
    const [supplierId, setSupplierId] = useState("all");
    const [status, setStatus] = useState("all");
    const [priority, setPriority] = useState("all");
    const [dateRange, setDateRange] = useState([null, null]);
    const [startDate, endDate] = dateRange;

    const [rowsPerPage, setRowsPerPage] = useState(10);
    const [page, setPage] = useState(1);
    const [loading, setLoading] = useState(true);
    const [optionsLoading, setOptionsLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [deletingId, setDeletingId] = useState(null);
    const [selectedIds, setSelectedIds] = useState([]);
    const [selectedOrder, setSelectedOrder] = useState(null);

    const [viewOpen, setViewOpen] = useState(false);
    const [editOpen, setEditOpen] = useState(false);
    const [addOpen, setAddOpen] = useState(false);

    const requestSequence = useRef(0);

    useEffect(() => {
        const timer = window.setTimeout(() => {
            setDebouncedSearch(search.trim());
            setPage(1);
        }, 350);

        return () => window.clearTimeout(timer);
    }, [search]);

    useEffect(() => {
        let active = true;

        const loadOptions = async () => {
            try {
                setOptionsLoading(true);
                const data = await getPurchaseOptions();
                if (!active) return;
                setSuppliers(
                    Array.isArray(data?.suppliers) ? data.suppliers : []
                );
            } catch (error) {
                console.error("Failed to load purchase order options", error);
                if (active) {
                    appToast.error(
                        error?.response?.data?.message ||
                            "Failed to load suppliers"
                    );
                }
            } finally {
                if (active) setOptionsLoading(false);
            }
        };

        loadOptions();

        return () => {
            active = false;
        };
    }, []);

    const loadOrders = useCallback(async () => {
        const requestId = ++requestSequence.current;

        try {
            setLoading(true);

            const data = await getPurchaseOrders({
                page,
                limit: rowsPerPage,
                search: debouncedSearch || undefined,
                supplierId:
                    supplierId !== "all" ? supplierId : undefined,
                status: status !== "all" ? status : undefined,
                priority: priority !== "all" ? priority : undefined,
                startDate: toApiDate(startDate),
                endDate: toApiDate(endDate),
            });

            if (requestId !== requestSequence.current) return;

            const nextRows = Array.isArray(data?.rows)
                ? data.rows.map(normalizeRow)
                : [];

            setRows(nextRows);
            setSummary((previous) => ({
                ...previous,
                ...(data?.summary || {}),
            }));
            setPagination({
                total: Number(data?.pagination?.total || 0),
                page: Number(data?.pagination?.page || page),
                limit: Number(data?.pagination?.limit || rowsPerPage),
                totalPages: Math.max(
                    1,
                    Number(data?.pagination?.totalPages || 1)
                ),
            });
            setSelectedIds((previous) =>
                previous.filter((id) =>
                    nextRows.some((row) => row.prID === id)
                )
            );
        } catch (error) {
            if (requestId !== requestSequence.current) return;
            console.error("Failed to load purchase orders", error);
            setRows([]);
            appToast.error(
                error?.response?.data?.message ||
                    "Failed to load purchase orders"
            );
        } finally {
            if (requestId === requestSequence.current) {
                setLoading(false);
            }
        }
    }, [
        debouncedSearch,
        endDate,
        page,
        priority,
        rowsPerPage,
        startDate,
        status,
        supplierId,
    ]);

    useEffect(() => {
        loadOrders();
    }, [loadOrders]);

    const formFields = useMemo(
        () => [
            {
                name: "orderNo",
                label: "Order ID",
                type: "text",
                placeholder: "Auto-generated when empty",
            },
            {
                name: "supplierId",
                label: "Supplier",
                type: "select",
                required: true,
                options: suppliers.map((supplier) => ({
                    value: supplier.id,
                    label: supplier.name,
                })),
            },
            {
                name: "orderDate",
                label: "Order Date",
                type: "date",
                required: true,
            },
            {
                name: "expectedDelivery",
                label: "Expected Delivery",
                type: "date",
            },
            {
                name: "totalItems",
                label: "Total Items",
                type: "number",
                required: true,
            },
            {
                name: "totalAmount",
                label: "Total Amount",
                type: "number",
                required: true,
            },
            {
                name: "priority",
                label: "Priority",
                type: "select",
                options: PRIORITY_OPTIONS,
            },
            {
                name: "status",
                label: "Status",
                type: "select",
                options: STATUS_OPTIONS,
            },
        ],
        [suppliers]
    );

    const viewFields = useMemo(
        () => [
            { key: "prCode", label: "Order ID" },
            { key: "prSupplier", label: "Supplier" },
            {
                key: "prOrderDate",
                label: "Order Date",
                render: (value) => formatDate(value),
            },
            {
                key: "prExpectedDelivery",
                label: "Expected Delivery",
                render: (value) => formatDate(value),
            },
            { key: "prTotalItems", label: "Total Items" },
            {
                key: "prTotalAmount",
                label: "Total Amount",
                render: (value) => formatMoney(value),
            },
            { key: "prPriority", label: "Priority" },
            { key: "prStatus", label: "Status" },
            { key: "prCreatedBy", label: "Created By" },
        ],
        [formatMoney]
    );

    const validateForm = (data) => {
        if (!data.supplierId) {
            appToast.error("Supplier is required");
            return false;
        }

        if (!data.orderDate) {
            appToast.error("Order date is required");
            return false;
        }

        if (Number(data.totalItems || 0) < 0) {
            appToast.error("Total items cannot be negative");
            return false;
        }

        if (Number(data.totalAmount || 0) < 0) {
            appToast.error("Total amount cannot be negative");
            return false;
        }

        if (
            data.expectedDelivery &&
            new Date(data.expectedDelivery) < new Date(data.orderDate)
        ) {
            appToast.error(
                "Expected delivery cannot be before the order date"
            );
            return false;
        }

        return true;
    };

    const handleAddSave = async (data) => {
        if (saving || !validateForm(data)) return;

        try {
            setSaving(true);
            await createPurchaseOrder(buildPayload(data));
            setAddOpen(false);
            if (page === 1) {
                await loadOrders();
            } else {
                setPage(1);
            }
            appToast.success("Purchase order created successfully");
        } catch (error) {
            console.error("Failed to create purchase order", error);
            appToast.error(
                error?.response?.data?.message ||
                    "Failed to create purchase order"
            );
        } finally {
            setSaving(false);
        }
    };

    const handleEditSave = async (data) => {
        if (
            saving ||
            !selectedOrder?.prID ||
            !validateForm(data)
        ) {
            return;
        }

        try {
            setSaving(true);
            await updatePurchaseOrder(
                selectedOrder.prID,
                buildPayload(data)
            );
            setEditOpen(false);
            setSelectedOrder(null);
            await loadOrders();
            appToast.success("Purchase order updated successfully");
        } catch (error) {
            console.error("Failed to update purchase order", error);
            appToast.error(
                error?.response?.data?.message ||
                    "Failed to update purchase order"
            );
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (row) => {
        const confirmed = window.confirm(
            `Are you sure you want to delete "${row.prCode}"?`
        );
        if (!confirmed) return;

        try {
            setDeletingId(row.prID);
            await deletePurchaseOrder(row.prID);

            if (rows.length === 1 && page > 1) {
                setPage((previous) => Math.max(1, previous - 1));
            } else {
                await loadOrders();
            }

            appToast.success("Purchase order deleted successfully");
        } catch (error) {
            console.error("Failed to delete purchase order", error);
            appToast.error(
                error?.response?.data?.message ||
                    "Failed to delete purchase order"
            );
        } finally {
            setDeletingId(null);
        }
    };

    const currentPageIds = rows.map((row) => row.prID);
    const allSelectedOnPage =
        currentPageIds.length > 0 &&
        currentPageIds.every((id) => selectedIds.includes(id));
    const someSelectedOnPage =
        currentPageIds.some((id) => selectedIds.includes(id)) &&
        !allSelectedOnPage;

    const handleToggleAllOnPage = (checked) => {
        if (checked) {
            setSelectedIds((previous) =>
                Array.from(new Set([...previous, ...currentPageIds]))
            );
            return;
        }

        const currentIds = new Set(currentPageIds);
        setSelectedIds((previous) =>
            previous.filter((id) => !currentIds.has(id))
        );
    };

    const handleToggleRow = (id, checked) => {
        setSelectedIds((previous) =>
            checked
                ? Array.from(new Set([...previous, id]))
                : previous.filter((item) => item !== id)
        );
    };

    const exportRows = useMemo(
        () =>
            rows.map((item) => ({
                "Order ID": item.prCode,
                Supplier: item.prSupplier,
                "Order Date": formatDate(item.prOrderDate),
                "Expected Delivery": formatDate(
                    item.prExpectedDelivery
                ),
                "Total Items": item.prTotalItems,
                "Total Amount": item.prTotalAmount,
                Priority: item.prPriority,
                Status: item.prStatus,
                "Created By": item.prCreatedBy,
            })),
        [rows]
    );

    const ensureRowsForExport = () => {
        if (!exportRows.length) {
            appToast.error("No purchase orders available to export");
            return false;
        }
        return true;
    };

    const handleExportCurrentCsv = async () => {
        if (!ensureRowsForExport()) return;

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(exportRows);
        const csv = XLSX.utils.sheet_to_csv(worksheet);
        const blob = new Blob([csv], {
            type: "text/csv;charset=utf-8;",
        });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `purchase_orders_page_${page}.csv`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        URL.revokeObjectURL(url);
    };

    const handleExportCurrentXls = async () => {
        if (!ensureRowsForExport()) return;

        const XLSX = await loadSpreadsheetLibrary();
        const worksheet = XLSX.utils.json_to_sheet(exportRows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Purchase Orders"
        );
        XLSX.writeFile(
            workbook,
            `purchase_orders_page_${page}.xlsx`
        );
    };

    const handleExportCurrentPdf = async () => {
        if (!ensureRowsForExport()) return;

        const { jsPDF, autoTable } = await loadPdfLibraries();
        const doc = new jsPDF();
        const columns = Object.keys(exportRows[0]);
        const tableRows = exportRows.map((row) =>
            columns.map((column) =>
                column === "Total Amount"
                    ? formatMoney(row[column])
                    : row[column]
            )
        );

        doc.text(
            `Purchase Orders - Page ${page}`,
            14,
            15
        );
        autoTable(doc, {
            head: [columns],
            body: tableRows,
            startY: 20,
            styles: { fontSize: 7 },
        });
        doc.save(`purchase_orders_page_${page}.pdf`);
    };

    const pageItems = makePageList(
        Math.min(page, pagination.totalPages),
        pagination.totalPages
    );

    const priorityClass = (value) => {
        if (value === "Low") return "bg-blue-100 text-blue-600";
        if (value === "High") return "bg-red-100 text-red-600";
        return "bg-amber-100 text-amber-600";
    };

    const statusClass = (value) => {
        if (value === "Approved") return "bg-blue-600 text-white";
        if (value === "Pending Approval")
            return "bg-amber-500 text-white";
        if (value === "Completed") return "bg-green-600 text-white";
        if (value === "Draft") return "bg-slate-500 text-white";
        if (value === "Cancelled")
            return "bg-slate-200 text-slate-600";
        return "bg-red-600 text-white";
    };

    return (
        <div className="space-y-4">
            <ProductsDate
                startDate={startDate}
                endDate={endDate}
                onChange={(dates) => {
                    setDateRange(dates);
                    setPage(1);
                }}
            />

            <ProductsHeader
                title="Purchase Order"
                breadcrumbs={[
                    { label: "Dashboard" },
                    { label: "Purchase Order", active: true },
                ]}
            />

            <PurchasesOverview {...summary} />

            <div className="rounded-md border bg-white dark:bg-slate-900">
                <div className="flex w-full flex-wrap items-center gap-2 p-3">
                    <div className="relative min-w-[220px] flex-1">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search order ID or supplier"
                            className="pl-8"
                            value={search}
                            onChange={(event) =>
                                setSearch(event.target.value)
                            }
                        />
                    </div>

                    <Select
                        value={status}
                        onValueChange={(value) => {
                            setStatus(value);
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-[180px]">
                            <SelectValue placeholder="Status" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                All Status
                            </SelectItem>
                            {STATUS_OPTIONS.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    value={option.value}
                                >
                                    {option.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={supplierId}
                        onValueChange={(value) => {
                            setSupplierId(value);
                            setPage(1);
                        }}
                        disabled={optionsLoading}
                    >
                        <SelectTrigger className="w-[210px]">
                            <SelectValue placeholder="All Suppliers" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                All Suppliers
                            </SelectItem>
                            {suppliers.map((supplier) => (
                                <SelectItem
                                    key={supplier.id}
                                    value={supplier.id}
                                >
                                    {supplier.name}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <Select
                        value={priority}
                        onValueChange={(value) => {
                            setPriority(value);
                            setPage(1);
                        }}
                    >
                        <SelectTrigger className="w-[160px]">
                            <SelectValue placeholder="Priority" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">
                                All Priority
                            </SelectItem>
                            {PRIORITY_OPTIONS.map((option) => (
                                <SelectItem
                                    key={option.value}
                                    value={option.value}
                                >
                                    {option.label}
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                size="sm"
                                variant="outline"
                                className="h-10 gap-2 bg-green-500 text-white hover:bg-green-600 hover:text-white"
                            >
                                <Upload className="h-4 w-4" />
                                Export
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-40"
                        >
                            <DropdownMenuItem
                                onClick={handleExportCurrentCsv}
                            >
                                CSV (this page)
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={handleExportCurrentXls}
                            >
                                Excel (this page)
                            </DropdownMenuItem>
                            <DropdownMenuItem
                                onClick={handleExportCurrentPdf}
                            >
                                PDF (this page)
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <ButtonComponent
                        title="Create Order"
                        isVisible
                        onClick={() => {
                            setSelectedOrder(null);
                            setAddOpen(true);
                        }}
                        className="gap-2 bg-blue-600 text-white hover:bg-orange-600"
                        icon={<Plus size={16} />}
                    />
                </div>

                <div className="overflow-x-auto">
                    <Table>
                        <TableHeader>
                            <TableRow className="bg-slate-200 dark:bg-slate-800">
                                <TableHead className="w-10">
                                    <Checkbox
                                        aria-label="Select all"
                                        checked={
                                            allSelectedOnPage
                                                ? true
                                                : someSelectedOnPage
                                                  ? "indeterminate"
                                                  : false
                                        }
                                        onCheckedChange={
                                            handleToggleAllOnPage
                                        }
                                    />
                                </TableHead>
                                <TableHead>Order ID</TableHead>
                                <TableHead>Supplier</TableHead>
                                <TableHead>Order Date</TableHead>
                                <TableHead>
                                    Expected Delivery
                                </TableHead>
                                <TableHead>Total Items</TableHead>
                                <TableHead>Total Amount</TableHead>
                                <TableHead>Priority</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Created By</TableHead>
                                <TableHead>Action</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={11}
                                        className="h-28 text-center"
                                    >
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading purchase orders…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : rows.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={11}
                                        className="h-28 text-center text-muted-foreground"
                                    >
                                        No purchase orders found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                rows.map((row) => (
                                    <TableRow key={row.prID}>
                                        <TableCell>
                                            <Checkbox
                                                aria-label={`Select ${row.prCode}`}
                                                checked={selectedIds.includes(
                                                    row.prID
                                                )}
                                                onCheckedChange={(checked) =>
                                                    handleToggleRow(
                                                        row.prID,
                                                        Boolean(checked)
                                                    )
                                                }
                                            />
                                        </TableCell>
                                        <TableCell>
                                            {row.prCode}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {row.prSupplier}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {formatDate(
                                                row.prOrderDate
                                            )}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {formatDate(
                                                row.prExpectedDelivery
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            {row.prTotalItems}
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {formatMoney(
                                                row.prTotalAmount
                                            )}
                                        </TableCell>
                                        <TableCell>
                                            <span
                                                className={`inline-flex min-w-20 items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${priorityClass(
                                                    row.prPriority
                                                )}`}
                                            >
                                                {row.prPriority}
                                            </span>
                                        </TableCell>
                                        <TableCell>
                                            <span
                                                className={`inline-flex min-w-28 items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${statusClass(
                                                    row.prStatus
                                                )}`}
                                            >
                                                {row.prStatus}
                                            </span>
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {row.prCreatedBy}
                                        </TableCell>
                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger
                                                    asChild
                                                >
                                                    <Button
                                                        variant="ghost"
                                                        size="icon"
                                                        className="h-8 w-8"
                                                    >
                                                        <MoreHorizontal className="h-4 w-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedOrder(
                                                                row
                                                            );
                                                            setViewOpen(
                                                                true
                                                            );
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" />
                                                        View
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedOrder(
                                                                row
                                                            );
                                                            setEditOpen(
                                                                true
                                                            );
                                                        }}
                                                    >
                                                        <Edit className="h-4 w-4" />
                                                        Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2 text-destructive"
                                                        disabled={
                                                            deletingId ===
                                                            row.prID
                                                        }
                                                        onClick={() =>
                                                            handleDelete(
                                                                row
                                                            )
                                                        }
                                                    >
                                                        {deletingId ===
                                                        row.prID ? (
                                                            <Loader2 className="h-4 w-4 animate-spin" />
                                                        ) : (
                                                            <Trash2 className="h-4 w-4" />
                                                        )}
                                                        {deletingId ===
                                                        row.prID
                                                            ? "Deleting..."
                                                            : "Delete"}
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

                <div className="flex flex-wrap items-center justify-between gap-3 border-t p-3">
                    <div className="flex items-center text-sm text-muted-foreground">
                        <span>Rows per page:</span>
                        <Select
                            value={String(rowsPerPage)}
                            onValueChange={(value) => {
                                setRowsPerPage(Number(value));
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="ml-2 h-8 w-[72px]">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {[10, 25, 50, 100].map((value) => (
                                    <SelectItem
                                        key={value}
                                        value={String(value)}
                                    >
                                        {value}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>

                    <div className="text-sm text-muted-foreground">
                        {pagination.total
                            ? `${(page - 1) * rowsPerPage + 1}-${Math.min(
                                  page * rowsPerPage,
                                  pagination.total
                              )} of ${pagination.total}`
                            : "0 results"}
                    </div>

                    <div className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={page <= 1 || loading}
                            onClick={() =>
                                setPage((previous) =>
                                    Math.max(1, previous - 1)
                                )
                            }
                        >
                            Prev
                        </Button>

                        {pageItems.map((item) =>
                            typeof item === "number" ? (
                                <Button
                                    key={item}
                                    size="sm"
                                    className={
                                        item === page
                                            ? "bg-blue-600 text-white hover:bg-blue-700"
                                            : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
                                    }
                                    onClick={() => setPage(item)}
                                    disabled={loading}
                                >
                                    {item}
                                </Button>
                            ) : (
                                <Button
                                    key={item}
                                    variant="ghost"
                                    size="sm"
                                    disabled
                                >
                                    …
                                </Button>
                            )
                        )}

                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={
                                page >= pagination.totalPages ||
                                loading
                            }
                            onClick={() =>
                                setPage((previous) =>
                                    Math.min(
                                        pagination.totalPages,
                                        previous + 1
                                    )
                                )
                            }
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>

            <DynamicViewModal
                open={viewOpen}
                onOpenChange={setViewOpen}
                title="Purchase Order Details"
                description="Complete purchase order information."
                data={selectedOrder}
                fields={viewFields}
            />

            <DynamicFormModal
                open={editOpen}
                onOpenChange={setEditOpen}
                title="Edit Purchase Order"
                description="Update purchase order information."
                initialData={getFormData(selectedOrder || {})}
                fields={formFields}
                onSubmit={handleEditSave}
            />

            <DynamicFormModal
                open={addOpen}
                onOpenChange={setAddOpen}
                title="Create Purchase Order"
                description="Create a new purchase order."
                initialData={{
                    orderNo: "",
                    supplierId: "",
                    orderDate: toInputDate(new Date()),
                    expectedDelivery: "",
                    totalItems: 0,
                    totalAmount: 0,
                    priority: "MEDIUM",
                    status: "DRAFT",
                }}
                fields={formFields}
                onSubmit={handleAddSave}
            />

            {saving && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/20">
                    <div className="flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm shadow-lg dark:bg-slate-900">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving purchase order…
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
}
