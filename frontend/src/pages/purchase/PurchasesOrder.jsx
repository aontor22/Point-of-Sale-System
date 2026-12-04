import { can } from "@/utils/permissions";
import React, { useMemo } from "react";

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
    Loader2,
    Search,
    PlusCircle,
    Plus,
    Trash2,
    Edit,
    Eye,
    MoreHorizontal,
    Upload,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ButtonComponent from "@/components/ui/ChangeButton";
import PurchasesOverview from "@/components/view/PurchasesOrderView";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import ProductsHeader from "@/components/ui/ProductHeader";
import usePurchasesOrder from "./logic/usePurchasesOrder";
import { useCurrency } from "@/context/CurrencyContext";

export const PRODUCT_VIEW_FIELDS = [
    { key: "prCode", label: "Order ID" },
    { key: "prSupplier", label: "Supplier" },
    { key: "prOrderDate", label: "Order Date" },
    { key: "prExpectedDelivery", label: "Expected Delivery" },
    { key: "prTotalItems", label: "Total Items" },
    { key: "prTotalAmount", label: "Total Amount" },
    { key: "prPriority", label: "Priority" },
    { key: "prStatus", label: "Status" },
    {
        key: "prCreatedBy",
        label: "Created By",
        render: (val) => val?.name || val?.fullName || "-",
    },
];

const priorityClass = (priority) => {
    if (priority === "High") return "bg-red-100 text-red-600";
    if (priority === "Medium") return "bg-amber-100 text-amber-600";
    return "bg-blue-100 text-blue-600";
};

const statusClass = (status) => {
    if (status === "Pending Approval") return "bg-orange-500 text-white";
    if (status === "Approved") return "bg-blue-600 text-white";
    if (status === "Draft") return "bg-slate-600 text-white";
    if (status === "Completed") return "bg-green-600 text-white";
    if (status === "Cancelled") return "bg-red-600 text-white";
    return "bg-slate-200 text-slate-600";
};

export default function PurchasesOrder() {
    const {
        search,
        setSearch,
        category,
        setCategory,
        status,
        setStatus,
        priority,
        setPriority,
        loading,
        selectedProduct,
        setSelectedProduct,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        addOpen,
        setAddOpen,
        dateRange,
        setDateRange,
        deletingId,
        options,
        filtered,
        totalOrders,
        activeOrders,
        draftOrders,
        pendingApproval,
        approvedOrders,
        totalValue,
        paginatedRows,
        rowsPerPage,
        setRowsPerPage,
        setPage,
        currentPage,
        totalPages,
        pageItems,
        selectedIds,
        allSelectedOnPage,
        someSelectedOnPage,
        handleToggleAllOnPage,
        handleToggleRow,
        handleExportCurrentCsv,
        handleExportCurrentPdf,
        handleExportCurrentXls,
        handleEditSave,
        handleAddSave,
        handleDelete,
    } = usePurchasesOrder();

    const [startDate, endDate] = dateRange;
    const { formatMoney } = useCurrency();
    const viewFields = useMemo(
        () => PRODUCT_VIEW_FIELDS.map((field) =>
            field.key === "prTotalAmount"
                ? { ...field, render: (value) => formatMoney(value) }
                : field
        ),
        [formatMoney]
    );

    const formFields = useMemo(
        () => [
            { name: "prCode", label: "Order ID", type: "text", required: true },
            {
                name: "prSupplierId",
                label: "Supplier",
                type: "select",
                required: true,
                options: options.suppliers.map((item) => ({
                    label: item.name,
                    value: item.id,
                })),
            },
            { name: "prOrderDateRaw", label: "Order Date", type: "date" },
            { name: "prExpectedDeliveryRaw", label: "Expected Delivery", type: "date" },
            { name: "prTotalItems", label: "Total Items", type: "number" },
            { name: "prTotalAmount", label: "Total Amount", type: "number" },
            {
                name: "prPriority",
                label: "Priority",
                type: "select",
                options: [
                    { label: "High", value: "High" },
                    { label: "Medium", value: "Medium" },
                    { label: "Low", value: "Low" },
                ],
            },
            {
                name: "prStatus",
                label: "Status",
                type: "select",
                options: [
                    { label: "Draft", value: "Draft" },
                    { label: "Pending Approval", value: "Pending Approval" },
                    { label: "Approved", value: "Approved" },
                    { label: "Completed", value: "Completed" },
                    { label: "Cancelled", value: "Cancelled" },
                ],
            },
        ],
        [options.suppliers]
    );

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

            <PurchasesOverview
                totalOrders={totalOrders}
                activeOrders={activeOrders}
                draftOrders={draftOrders}
                pendingApproval={pendingApproval}
                approvedOrders={approvedOrders}
                totalValue={totalValue}
            />

            <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-white dark:bg-slate-900">
                <div className="flex w-full items-center p-3 gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search product, SKU, brand"
                            className="pl-8 dark:bg-slate-900"
                            value={search}
                            onChange={(e) => {
                                setSearch(e.target.value);
                                setPage(1);
                            }}
                        />
                    </div>

                    <div className="ml-auto gap-3 flex">
                        <Select
                            value={status}
                            onValueChange={(value) => {
                                setStatus(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="All Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Status</SelectItem>
                                <SelectItem value="Pending Approval">Pending Approval</SelectItem>
                                <SelectItem value="Approved">Approved</SelectItem>
                                <SelectItem value="Draft">Draft</SelectItem>
                                <SelectItem value="Completed">Completed</SelectItem>
                                <SelectItem value="Cancelled">Cancelled</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={category}
                            onValueChange={(value) => {
                                setCategory(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="All Supplier" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Suppliers</SelectItem>
                                {options.suppliers.map((item) => (
                                    <SelectItem key={item.id} value={item.id}>
                                        {item.name}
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
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="All Priority" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Priority</SelectItem>
                                <SelectItem value="High">High</SelectItem>
                                <SelectItem value="Medium">Medium</SelectItem>
                                <SelectItem value="Low">Low</SelectItem>
                            </SelectContent>
                        </Select>
                    </div>

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                size="sm"
                                variant="outline"
                                className="gap-2 h-10 bg-green-500 dark:bg-green-500 text-white"
                            >
                                <Upload className="h-4 w-4" />
                                Export
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-40">
                            <DropdownMenuItem onClick={handleExportCurrentCsv}>
                                CSV (this page)
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={handleExportCurrentXls}>
                                Excel (this page)
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={handleExportCurrentPdf}>
                                PDF (this page)
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <ButtonComponent
                        title="Create Order"
                        permission="purchases.orders.create"
                        onClick={() => {
                            setSelectedProduct(null);
                            setAddOpen(true);
                        }}
                        className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
                        icon={<Plus size={16} />}
                    >
                        <PlusCircle size={20} />
                    </ButtonComponent>
                </div>

                <div className="overflow-hidden">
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
                                        onCheckedChange={handleToggleAllOnPage}
                                    />
                                </TableHead>
                                <TableHead>Order ID</TableHead>
                                <TableHead>Supplier</TableHead>
                                <TableHead>Order Date</TableHead>
                                <TableHead>Expected Delivery</TableHead>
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
                                    <TableCell colSpan={11} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading purchase orders…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                                        No purchase orders found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedRows.map((r) => (
                                    <TableRow key={r.prID}>
                                        <TableCell>
                                            <Checkbox
                                                aria-label={`Select ${r.prCode}`}
                                                checked={selectedIds.includes(r.prID)}
                                                onCheckedChange={(checked) => handleToggleRow(r.prID, checked)}
                                            />
                                        </TableCell>
                                        <TableCell>{r.prCode}</TableCell>
                                        <TableCell>{r.prSupplier}</TableCell>
                                        <TableCell>{r.prOrderDate}</TableCell>
                                        <TableCell>{r.prExpectedDelivery}</TableCell>
                                        <TableCell>{r.prTotalItems}</TableCell>
                                        <TableCell>{formatMoney(r.prTotalAmount)}</TableCell>
                                        <TableCell>
                                            <div className={`inline-flex min-w-16 items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${priorityClass(r.prPriority)}`}>
                                                {r.prPriority}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className={`inline-flex min-w-20 items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${statusClass(r.prStatus)}`}>
                                                {r.prStatus}
                                            </div>
                                        </TableCell>
                                        <TableCell>{r.prCreatedBy?.name || r.prCreatedBy?.fullName || "-"}</TableCell>
                                        <TableCell>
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
                                                            setSelectedProduct(r);
                                                            setViewOpen(true);
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" /> View
                                                    </DropdownMenuItem>
                                                    {can("purchases.orders.update") && (
                                                        <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedProduct(r);
                                                            setEditOpen(true);
                                                        }}
                                                    >
                                                        <Edit className="h-4 w-4" /> Edit
                                                    </DropdownMenuItem>
                                                    )}
                                                    {can("purchases.orders.delete") && (
                                                        <DropdownMenuItem
                                                        className="gap-2 text-destructive"
                                                        disabled={deletingId === r.prID}
                                                        onClick={() => handleDelete(r.prID, r.prCode)}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        {deletingId === r.prID ? "Deleting..." : "Delete"}
                                                    </DropdownMenuItem>
                                                    )}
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
                    <div className="flex items-center text-sm text-muted-foreground">
                        <span className="p-4">Row per page:</span>
                        <Select
                            value={String(rowsPerPage)}
                            onValueChange={(value) => {
                                setRowsPerPage(Number(value));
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
                        <Button variant="ghost" size="sm" disabled={currentPage === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
                            Prev
                        </Button>
                        {pageItems.map((item, idx) =>
                            typeof item === "number" ? (
                                <Button
                                    key={idx}
                                    className={item === currentPage ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white dark:bg-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-slate-600 text-slate-800"}
                                    size="sm"
                                    onClick={() => setPage(item)}
                                >
                                    {item}
                                </Button>
                            ) : (
                                <Button key={idx} variant="ghost" size="sm" disabled>
                                    …
                                </Button>
                            )
                        )}
                        <Button variant="ghost" size="sm" disabled={currentPage === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
                            Next
                        </Button>
                    </div>
                </div>
            </div>

            <DynamicViewModal
                open={viewOpen}
                onOpenChange={setViewOpen}
                title="Purchase order details"
                description="Quick view of the purchase order information."
                data={selectedProduct}
                fields={viewFields}
            />

            <DynamicFormModal
                open={addOpen && can("purchases.orders.create")}
                onOpenChange={setAddOpen}
                title="Create purchase order"
                description="Create a new purchase order."
                initialData={{ prPriority: "Medium", prStatus: "Draft" }}
                fields={formFields}
                onSubmit={handleAddSave}
            />

            <DynamicFormModal
                open={editOpen && can("purchases.orders.update")}
                onOpenChange={setEditOpen}
                title="Edit purchase order"
                description="Update purchase order information."
                initialData={selectedProduct || {}}
                fields={formFields}
                onSubmit={handleEditSave}
            />

            <Footer />
        </div>
    );
}
