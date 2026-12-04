import { can } from "@/utils/permissions";
import React from "react";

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
import PurchasesOverview from "@/components/view/PurchaseView";
import ProductsHeader from "@/components/ui/ProductHeader";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import usePurchases from "./logic/usePurchases";
import { useCurrency } from "@/context/CurrencyContext";

const paymentClass = (status) => {
    if (status === "Paid") return "bg-emerald-600 text-white";
    if (status === "Partial") return "bg-blue-600 text-white";
    if (status === "Overdue") return "bg-red-600 text-white";
    if (status === "Pending") return "bg-amber-600 text-white";
    return "bg-slate-200 text-slate-600";
};

const deliveryClass = (status) => {
    if (status === "Delivered") return "bg-emerald-100 text-green-600";
    if (status === "Partially Returned") return "bg-orange-100 text-orange-700";
    if (status === "Returned") return "bg-purple-100 text-purple-700";
    if (status === "In Transit") return "bg-blue-100 text-blue-600";
    if (status === "Processing") return "bg-amber-100 text-amber-600";
    return "bg-slate-200 text-slate-600";
};

export default function Purchases() {
    const {
        search,
        setSearch,
        category,
        setCategory,
        status,
        setStatus,
        loading,
        optionsLoading,
        saving,
        dateRange,
        setDateRange,
        options,
        pagination,
        filtered,
        totalPurchasesAmount,
        paidAmount,
        pendingPaymentAmount,
        paidOrders,
        pendingOrders,
        rowsPerPage,
        setRowsPerPage,
        setPage,
        totalPages,
        currentPage,
        paginatedRows,
        pageItems,
        selectedIds,
        allSelectedOnPage,
        someSelectedOnPage,
        deletingId,

        selectedItem,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        addOpen,
        setAddOpen,
        viewFields,
        addFormFields,
        editFormFields,
        handleView,
        handleEdit,
        handleAddSave,
        handleEditSave,

        handleToggleAllOnPage,
        handleToggleRow,
        handleDelete,
        handleExportCurrentCsv,
        handleExportCurrentPdf,
        handleExportCurrentXls,
    } = usePurchases();

    const [startDate, endDate] = dateRange;
    const { formatMoney } = useCurrency();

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
                title="Purchase"
                breadcrumbs={[
                    { label: "Dashboard" },
                    { label: "Purchase", active: true },
                ]}
            />

            <PurchasesOverview
                totalPurchasesAmount={totalPurchasesAmount}
                paidAmount={paidAmount}
                pendingPaymentAmount={pendingPaymentAmount}
                paidOrders={paidOrders}
                pendingOrders={pendingOrders}
            />

            <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-white dark:bg-slate-900">
                <div className="flex w-full items-center p-3 gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            placeholder="Search purchase, supplier, product or SKU"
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
                            value={category}
                            disabled={optionsLoading}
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
                            value={status}
                            onValueChange={(value) => {
                                setStatus(value);
                                setPage(1);
                            }}
                        >
                            <SelectTrigger className="w-42.5">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Payment</SelectItem>
                                <SelectItem value="Paid">Paid</SelectItem>
                                <SelectItem value="Pending">Pending</SelectItem>
                                <SelectItem value="Overdue">Overdue</SelectItem>
                                <SelectItem value="Partial">Partial</SelectItem>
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
                        title="New Purchase"
                        permission="purchases.create"
                        onClick={() => setAddOpen(true)}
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
                                <TableHead>Purchase ID</TableHead>
                                <TableHead>Supplier</TableHead>
                                <TableHead>Date</TableHead>
                                <TableHead>Product</TableHead>
                                <TableHead>Quantity</TableHead>
                                <TableHead>Unit Price</TableHead>
                                <TableHead>Total Amount</TableHead>
                                <TableHead>Payment</TableHead>
                                <TableHead>Delivery</TableHead>
                                <TableHead>Action</TableHead>
                            </TableRow>
                        </TableHeader>

                        <TableBody>
                            {loading ? (
                                <TableRow>
                                    <TableCell colSpan={11} className="h-24 text-center">
                                        <div className="inline-flex items-center gap-2 text-muted-foreground">
                                            <Loader2 className="h-4 w-4 animate-spin" />
                                            Loading purchases…
                                        </div>
                                    </TableCell>
                                </TableRow>
                            ) : filtered.length === 0 ? (
                                <TableRow>
                                    <TableCell
                                        colSpan={11}
                                        className="h-24 text-center text-muted-foreground"
                                    >
                                        No purchases found
                                    </TableCell>
                                </TableRow>
                            ) : (
                                paginatedRows.map((r) => (
                                    <TableRow key={r.poID}>
                                        <TableCell>
                                            <Checkbox
                                                aria-label={`Select ${r.poCode}`}
                                                checked={selectedIds.includes(r.poID)}
                                                onCheckedChange={(checked) =>
                                                    handleToggleRow(r.poID, Boolean(checked))
                                                }
                                            />
                                        </TableCell>

                                        <TableCell>{r.poCode}</TableCell>
                                        <TableCell className="whitespace-nowrap">
                                            {r.poSupplier}
                                        </TableCell>
                                        <TableCell>{r.poDate}</TableCell>
                                        <TableCell>{r.poProduct}</TableCell>
                                        <TableCell>{r.poQuantity}</TableCell>
                                        <TableCell>{formatMoney(r.poUnitPrice)}</TableCell>
                                        <TableCell>{formatMoney(r.poTotalAmount)}</TableCell>

                                        <TableCell>
                                            <div
                                                className={`inline-flex items-center justify-center px-3 py-1 min-w-20 h-7 rounded-full text-xs font-medium ${paymentClass(
                                                    r.poPaymentStatus
                                                )}`}
                                            >
                                                {r.poPaymentStatus}
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <div
                                                className={`inline-flex items-center justify-center px-3 py-1 min-w-20 h-7 rounded-full text-xs font-medium ${deliveryClass(
                                                    r.poDeliveryStatus
                                                )}`}
                                            >
                                                {r.poDeliveryStatus}
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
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
                                                        onClick={() => handleView(r)}
                                                    >
                                                        <Eye className="h-4 w-4" /> View
                                                    </DropdownMenuItem>
                                                    {can("purchases.update") && (
                                                        <DropdownMenuItem
                                                        className="gap-2"
                                                        onClick={() => handleEdit(r)}
                                                    >
                                                        <Edit className="h-4 w-4" /> Edit
                                                    </DropdownMenuItem>
                                                    )}
                                                    {can("purchases.delete") && ![
                                                        "RECEIVED",
                                                        "PARTIALLY_RETURNED",
                                                        "RETURNED",
                                                    ].includes(r.raw?.status) && (
                                                        <DropdownMenuItem
                                                            className="gap-2 text-destructive"
                                                            disabled={deletingId === r.poID}
                                                            onClick={() => handleDelete(r.poID, r.poCode)}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                            {deletingId === r.poID ? "Deleting..." : "Delete"}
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

                    <div className="text-sm text-muted-foreground">
                        {pagination.total
                            ? `${(currentPage - 1) * rowsPerPage + 1}-${Math.min(
                                  currentPage * rowsPerPage,
                                  pagination.total
                              )} of ${pagination.total}`
                            : "0 results"}
                    </div>

                    <div className="flex items-center gap-1">
                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={currentPage === 1 || loading}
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
                                            : "bg-white dark:bg-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-slate-600 text-slate-800"
                                    }
                                    size="sm"
                                    onClick={() => setPage(item)}
                                    disabled={loading}
                                >
                                    {item}
                                </Button>
                            ) : (
                                <Button key={idx} variant="ghost" size="sm" disabled>
                                    …
                                </Button>
                            )
                        )}

                        <Button
                            variant="ghost"
                            size="sm"
                            disabled={currentPage === totalPages || loading}
                            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        >
                            Next
                        </Button>
                    </div>
                </div>
            </div>

            <DynamicViewModal
                open={viewOpen}
                onOpenChange={setViewOpen}
                title="Purchase details"
                description="Quick view of the purchase information."
                data={selectedItem}
                fields={viewFields}
            />

            <DynamicFormModal
                open={addOpen && can("purchases.create")}
                onOpenChange={setAddOpen}
                title="New Purchase"
                description="Create a new purchase entry."
                initialData={{
                    supplierId: "",
                    productId: "",
                    quantity: 1,
                    costPrice: 0,
                    paymentStatus: "PENDING",
                    paymentMethod: "CASH",
                    deliveryStatus: "PROCESSING",
                    storeId: "none",
                    warehouseId: "none",
                }}
                fields={addFormFields}
                onSubmit={handleAddSave}
            />

            <DynamicFormModal
                open={editOpen && can("purchases.update")}
                onOpenChange={setEditOpen}
                title="Edit Purchase"
                description="Update purchase supplier, payment and delivery information."
                initialData={selectedItem || {}}
                fields={editFormFields}
                onSubmit={handleEditSave}
            />

            {saving && (
                <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/20">
                    <div className="flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm shadow-lg dark:bg-slate-900">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Saving purchase…
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
}
