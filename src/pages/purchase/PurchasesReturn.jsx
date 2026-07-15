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
    Trash2,
    Edit,
    Eye,
    MoreHorizontal,
    Upload,
    Plus,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ButtonComponent from "@/components/ui/ChangeButton";
import PurchasesOverview from "@/components/view/PurchasesReturnView";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import ProductsHeader from "@/components/ui/ProductHeader";
import usePurchasesReturn from "./logic/usePurchasesReturn";
import { useCurrency } from "@/context/CurrencyContext";

const RETURN_VIEW_FIELDS = [
    { key: "returnCode", label: "Return ID" },
    { key: "purchaseOrderCode", label: "Purchase Order" },
    { key: "supplier", label: "Supplier" },
    { key: "returnDate", label: "Return Date" },
    { key: "product", label: "Product" },
    { key: "qtyReturned", label: "Qty Returned" },
    { key: "refundAmount", label: "Refund Amount" },
    { key: "reason", label: "Reason" },
    { key: "status", label: "Status" },
];

const statusClass = (status) => {
    if (status === "Approved") return "bg-blue-600 text-white";
    if (status === "Pending") return "bg-amber-500 text-white";
    if (status === "Completed") return "bg-green-600 text-white";
    if (status === "Processing") return "bg-orange-600 text-white";
    if (status === "Rejected") return "bg-red-600 text-white";
    return "bg-slate-200 text-slate-600";
};

const reasonClass = (reason) => {
    if (reason === "Defective Units") return "bg-red-100 text-red-600";
    if (reason === "Wrong Model") return "bg-purple-100 text-purple-600";
    if (reason === "Damaged in Transit") return "bg-orange-100 text-orange-600";
    if (reason === "Customer Order Cancelled") return "bg-slate-200 text-slate-600";
    if (reason === "Excess Stock") return "bg-blue-100 text-blue-600";
    if (reason === "Wrong Specifications") return "bg-purple-100 text-purple-600";
    if (reason === "Quality Issues") return "bg-pink-100 text-pink-600";
    return "bg-slate-100 text-slate-600";
};

export default function PurchasesReturn() {
    const {
        search,
        setSearch,
        category,
        setCategory,
        reasons,
        setReason,
        status,
        setStatus,
        loading,
        selectedReturn,
        setSelectedReturn,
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
        isInventoryReportVisible,
        rowsPerPage,
        setRowsPerPage,
        currentPage,
        totalPages,
        pageItems,
        paginatedRows,
        selectedIds,
        allSelectedOnPage,
        someSelectedOnPage,
        filtered,
        totalReturns,
        totalItemsReturned,
        pendingReturns,
        completedReturns,
        totalRefund,
        handleToggleAllOnPage,
        handleToggleRow,
        handleEditSave,
        handleAddSave,
        handleDelete,
        handleExportCurrentCsv,
        handleExportCurrentPdf,
        handleExportCurrentXls,
        setPage,
    } = usePurchasesReturn();

    const [startDate, endDate] = dateRange;
    const { formatMoney } = useCurrency();
    const viewFields = useMemo(
        () => RETURN_VIEW_FIELDS.map((field) =>
            field.key === "refundAmount"
                ? { ...field, render: (value) => formatMoney(value) }
                : field
        ),
        [formatMoney]
    );

    const formFields = useMemo(
        () => [
            {
                name: "returnCode",
                label: "Return ID",
                type: "text",
                placeholder: "Auto-generated when empty",
            },
            {
                name: "purchaseOrderCode",
                label: "Purchase Order",
                type: "select",
                required: true,
                options: options.purchaseOrders.map((item) => ({
                    label: item.orderNo,
                    value: item.orderNo,
                })),
            },
            {
                name: "supplierId",
                label: "Supplier",
                type: "select",
                required: true,
                options: options.suppliers.map((item) => ({
                    label: item.name,
                    value: item.id,
                })),
            },
            { name: "returnDateRaw", label: "Return Date", type: "date", required: true },
            {
                name: "productId",
                label: "Product",
                type: "select",
                required: true,
                options: options.products.map((item) => ({
                    label: item.name,
                    value: item.id,
                })),
            },
            { name: "qtyReturned", label: "Qty Returned", type: "number", required: true },
            { name: "refundAmount", label: "Refund Amount", type: "number", required: true },
            {
                name: "reason",
                label: "Reason",
                type: "select",
                options: [
                    { label: "Defective Units", value: "Defective Units" },
                    { label: "Wrong Model", value: "Wrong Model" },
                    { label: "Damaged in Transit", value: "Damaged in Transit" },
                    { label: "Customer Order Cancelled", value: "Customer Order Cancelled" },
                    { label: "Excess Stock", value: "Excess Stock" },
                    { label: "Wrong Specifications", value: "Wrong Specifications" },
                    { label: "Quality Issues", value: "Quality Issues" },
                ],
            },
            {
                name: "status",
                label: "Status",
                type: "select",
                options: [
                    { label: "Pending", value: "Pending" },
                    { label: "Approved", value: "Approved" },
                    { label: "Processing", value: "Processing" },
                    { label: "Completed", value: "Completed" },
                    { label: "Rejected", value: "Rejected" },
                ],
            },
        ],
        [options.suppliers, options.products, options.purchaseOrders]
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
                title="Purchase Return"
                breadcrumbs={[
                    { label: "Dashboard" },
                    { label: "Purchase Return", active: true },
                ]}
            />

            <PurchasesOverview
                totalReturns={totalReturns}
                totalItemsReturned={totalItemsReturned}
                pendingReturns={pendingReturns}
                completedReturns={completedReturns}
                totalRefund={totalRefund}
            />

            <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-white dark:bg-slate-900">
                <div className="flex w-full items-center p-3 gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search product, SKU, brand"
                            className="pl-8"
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
                                <SelectItem value="Approved">Approved</SelectItem>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Completed">Completed</SelectItem>
                                <SelectItem value="Processing">Processing</SelectItem>
                                <SelectItem value="Rejected">Rejected</SelectItem>
                            </SelectContent>
                        </Select>

                        <Select
                            value={reasons}
                            onValueChange={(value) => {
                                setReason(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="All Reasons" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Reasons</SelectItem>
                                <SelectItem value="Defective Units">Defective Units</SelectItem>
                                <SelectItem value="Wrong Model">Wrong Model</SelectItem>
                                <SelectItem value="Damaged in Transit">Damaged in Transit</SelectItem>
                                <SelectItem value="Customer Order Cancelled">Customer Order Cancelled</SelectItem>
                                <SelectItem value="Excess Stock">Excess Stock</SelectItem>
                                <SelectItem value="Wrong Specifications">Wrong Specifications</SelectItem>
                                <SelectItem value="Quality Issues">Quality Issues</SelectItem>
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
                                <SelectValue placeholder="All Suppliers" />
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
                            <DropdownMenuItem onClick={handleExportCurrentCsv}>CSV (this page)</DropdownMenuItem>
                            <DropdownMenuItem onClick={handleExportCurrentXls}>Excel (this page)</DropdownMenuItem>
                            <DropdownMenuItem onClick={handleExportCurrentPdf}>PDF (this page)</DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    <ButtonComponent
                        title="New Return"
                        isVisible={isInventoryReportVisible}
                        onClick={() => {
                            setSelectedReturn(null);
                            setAddOpen(true);
                        }}
                        className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
                        icon={<Plus size={16} />}
                    />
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
                                <TableHead>Return ID</TableHead>
                                <TableHead>Purchase Order</TableHead>
                                <TableHead>Supplier</TableHead>
                                <TableHead>Return Date</TableHead>
                                <TableHead>Product</TableHead>
                                <TableHead>Qty Returned</TableHead>
                                <TableHead>Refund Amount</TableHead>
                                <TableHead>Reason</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Action</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading purchase returns…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center text-muted-foreground">
                                        No purchase returns found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedRows.map((r) => (
                                    <TableRow key={r.returnID}>
                                        <TableCell>
                                            <Checkbox
                                                aria-label={`Select ${r.returnCode}`}
                                                checked={selectedIds.includes(r.returnID)}
                                                onCheckedChange={(checked) => handleToggleRow(r.returnID, checked)}
                                            />
                                        </TableCell>
                                        <TableCell>{r.returnCode}</TableCell>
                                        <TableCell>{r.purchaseOrderCode}</TableCell>
                                        <TableCell>{r.supplier}</TableCell>
                                        <TableCell>{r.returnDate}</TableCell>
                                        <TableCell>{r.product}</TableCell>
                                        <TableCell>{r.qtyReturned}</TableCell>
                                        <TableCell>{formatMoney(r.refundAmount)}</TableCell>
                                        <TableCell>
                                            <div className={`inline-flex items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${reasonClass(r.reason)}`}>
                                                {r.reason}
                                            </div>
                                        </TableCell>
                                        <TableCell>
                                            <div className={`inline-flex min-w-20 items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${statusClass(r.status)}`}>
                                                {r.status}
                                            </div>
                                        </TableCell>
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
                                                            setSelectedReturn(r);
                                                            setViewOpen(true);
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" /> View
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => {
                                                            setSelectedReturn(r);
                                                            setEditOpen(true);
                                                        }}
                                                    >
                                                        <Edit className="h-4 w-4" /> Edit
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem
                                                        className="gap-2 text-destructive"
                                                        disabled={deletingId === r.returnID}
                                                        onClick={() => handleDelete(r.returnID, r.returnCode)}
                                                    >
                                                        <Trash2 className="h-4 w-4" />
                                                        {deletingId === r.returnID ? "Deleting..." : "Delete"}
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
                title="Purchase return details"
                description="Quick view of the purchase return information."
                data={selectedReturn}
                fields={viewFields}
            />

            <DynamicFormModal
                open={addOpen}
                onOpenChange={setAddOpen}
                title="Create purchase return"
                description="Create a new purchase return."
                initialData={{
                    returnCode: "",
                    purchaseOrderCode: "",
                    supplierId: "",
                    returnDateRaw: new Date().toISOString().slice(0, 10),
                    productId: "",
                    qtyReturned: 1,
                    refundAmount: 0,
                    reason: "",
                    status: "Pending",
                }}
                fields={formFields}
                onSubmit={handleAddSave}
            />

            <DynamicFormModal
                open={editOpen}
                onOpenChange={setEditOpen}
                title="Edit purchase return"
                description="Update purchase return information."
                initialData={selectedReturn || {}}
                fields={formFields}
                onSubmit={handleEditSave}
            />

            <Footer />
        </div>
    );
}
