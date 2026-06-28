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
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import {
    MoreHorizontal,
    Filter,
    Search,
    Loader2,
    Edit,
    Eye,
    Trash2,
    Upload,
    RefreshCw,
} from "lucide-react";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ExportsButtons from "@/components/ui/ExportsButtons";
import AddImport from "@/components/ui/AddImport";
import { hasPermission } from "@/utils/permissions";

import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";

import {
    useProductsPage,
    PRODUCT_VIEW_FIELDS,
    PRODUCT_FORM_FIELDS,
} from "./logic/useProductsPage";

export { PRODUCT_VIEW_FIELDS, PRODUCT_FORM_FIELDS };

const getInitials = (name = "") => {
    return name
        .split(" ")
        .filter(Boolean)
        .map((word) => word[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "PR";
};

export default function ProductsPage() {
    const {
        search,
        setSearch,
        category,
        setCategory,
        brand,
        setBrand,
        loading,
        categories,
        brands,

        rowsPerPage,
        setRowsPerPage,
        page,
        setPage,
        totalPages,
        currentPage,
        paginatedRows,
        pageItems,

        selectedSkus,
        allSelectedOnPage,
        someSelectedOnPage,
        handleToggleAllOnPage,
        handleToggleRow,

        selectedProduct,
        setSelectedProduct,
        viewOpen,
        setViewOpen,
        editOpen,
        setEditOpen,
        addOpen,
        setAddOpen,

        deletingId,
        handleDelete,

        viewFields,
        formFields,
        handleEditSave,
        handleAddSave,

        fileInputRef,
        handleImportButtonClick,
        handleFileChange,
        handleExportPdf,
        handleExportXls,
        handleExportCurrentCsv,
        handleExportCurrentPdf,
        handleExportCurrentXls,
        handleRefresh,

        startDate,
        endDate,
        setDateRange,
    } = useProductsPage();

    const canCreateProduct = hasPermission("products.create");
    const canUpdateProduct = hasPermission("products.update");
    const canDeleteProduct = hasPermission("products.delete");
    const canExportReports = hasPermission("reports.export");
    const canSelectRows = canUpdateProduct || canDeleteProduct;
    const tableColumnCount = canSelectRows ? 10 : 9;

    return (
        <div className="space-y-4">
            <ProductsDate
                startDate={startDate}
                endDate={endDate}
                onChange={(dates) => setDateRange(dates)}
            />

            <div className="flex items-center justify-between gap-3">
                <ProductHeader
                    title="Products"
                    breadcrumbs={[
                        { label: "Dashboard" },
                        { label: "Products", active: true },
                    ]}
                />

                <div className="flex gap-2">
                    {canExportReports ? (
                        <ExportsButtons
                            onExportPdf={handleExportPdf}
                            onExportXls={handleExportXls}
                            onRefresh={handleRefresh}
                        />
                    ) : (
                        <Button
                            variant="outline"
                            size="icon"
                            className="h-10 w-10 rounded-md border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:bg-slate-800"
                            onClick={handleRefresh}
                            title="Refresh"
                        >
                            <RefreshCw className="h-5 w-5 text-slate-700 dark:text-slate-300" />
                        </Button>
                    )}

                    {canCreateProduct && (
                        <AddImport
                            onAddClick={() => {
                                setSelectedProduct(null);
                                setAddOpen(true);
                            }}
                            onImportClick={handleImportButtonClick}
                        />
                    )}
                </div>
            </div>

            <input
                ref={fileInputRef}
                type="file"
                accept=".csv,.xls,.xlsx,.pdf"
                multiple
                className="hidden"
                onChange={handleFileChange}
            />

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-800">
                <div className="flex min-w-[260px] flex-1 items-center gap-2">
                    <div className="relative w-full max-w-sm">
                        <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                        <Input
                            placeholder="Search product, SKU, brand"
                            className="pl-8 dark:bg-slate-900"
                            value={search}
                            onChange={(e) => setSearch(e.target.value)}
                        />
                    </div>

                    <Select value={category} onValueChange={setCategory}>
                        <SelectTrigger className="w-42.5 dark:bg-slate-900">
                            <SelectValue placeholder="Category" />
                        </SelectTrigger>

                        <SelectContent>
                            <SelectItem value="all">All Categories</SelectItem>

                            {categories.map((item) => {
                                const value = item._id || item.id;
                                const label = item.name || item.title || value;

                                return (
                                    <SelectItem key={value} value={value}>
                                        {label}
                                    </SelectItem>
                                );
                            })}
                        </SelectContent>
                    </Select>

                    <Select value={brand} onValueChange={setBrand}>
                        <SelectTrigger className="w-42.5 dark:bg-slate-900">
                            <SelectValue placeholder="Brand" />
                        </SelectTrigger>

                        <SelectContent>
                            <SelectItem value="all">All Brands</SelectItem>

                            {brands.map((item) => {
                                const value = item._id || item.id;
                                const label = item.name || item.title || value;

                                return (
                                    <SelectItem key={value} value={value}>
                                        {label}
                                    </SelectItem>
                                );
                            })}
                        </SelectContent>
                    </Select>
                </div>

                <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900">
                        <Filter className="h-4 w-4" />
                        Filters
                    </Button>

                    {canExportReports && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    size="sm"
                                    variant="outline"
                                    className="gap-2 dark:bg-slate-900"
                                >
                                    <Upload className="h-4 w-4" />
                                    Export
                                </Button>
                            </DropdownMenuTrigger>

                            <DropdownMenuContent align="end" className="w-40">
                                <DropdownMenuItem onClick={handleExportCurrentCsv}>
                                    CSV this page
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={handleExportCurrentXls}>
                                    Excel this page
                                </DropdownMenuItem>
                                <DropdownMenuItem onClick={handleExportCurrentPdf}>
                                    PDF this page
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
            </div>

            <div className="overflow-hidden rounded-md border">
                <Table>
                    <TableHeader>
                        <TableRow className="bg-slate-200 dark:bg-slate-800">
                            {canSelectRows && (
                                <TableHead className="w-10">
                                    <Checkbox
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
                            )}

                            <TableHead>SKU</TableHead>
                            <TableHead>Product Name</TableHead>
                            <TableHead>Category</TableHead>
                            <TableHead>Brand</TableHead>
                            <TableHead className="text-right">Price</TableHead>
                            <TableHead>Unit</TableHead>
                            <TableHead className="text-right">Qty</TableHead>
                            <TableHead>Created By</TableHead>
                            <TableHead className="w-15 text-right">Actions</TableHead>
                        </TableRow>
                    </TableHeader>

                    <TableBody>
                        {loading ? (
                            <TableRow>
                                <TableCell colSpan={tableColumnCount} className="h-24 text-center">
                                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                                        <Loader2 className="h-4 w-4 animate-spin" />
                                        Loading products...
                                    </div>
                                </TableCell>
                            </TableRow>
                        ) : paginatedRows.length === 0 ? (
                            <TableRow>
                                <TableCell
                                    colSpan={tableColumnCount}
                                    className="h-24 text-center text-muted-foreground"
                                >
                                    No products found
                                </TableCell>
                            </TableRow>
                        ) : (
                            paginatedRows.map((r) => {
                                const rowId = r._id || r.id || r.sku;

                                return (
                                    <TableRow key={rowId}>
                                        {canSelectRows && (
                                            <TableCell>
                                                <Checkbox
                                                    checked={selectedSkus.includes(r.sku)}
                                                    onCheckedChange={(checked) =>
                                                        handleToggleRow(r.sku, checked)
                                                    }
                                                />
                                            </TableCell>
                                        )}

                                        <TableCell className="font-medium">
                                            {r.sku}
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex items-center gap-3">
                                                {r.image ? (
                                                    <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-slate-100">
                                                        <img
                                                            src={r.image}
                                                            alt={r.name || "Product"}
                                                            className="h-6 w-6 object-contain"
                                                            loading="lazy"
                                                        />
                                                    </div>
                                                ) : (
                                                    <div className="flex h-8 w-8 items-center justify-center rounded-sm bg-blue-100 text-xs font-semibold text-blue-700">
                                                        {getInitials(r.name)}
                                                    </div>
                                                )}

                                                <div className="flex flex-col">
                                                    <span className="font-medium">
                                                        {r.name}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground">
                                                        #{r.sku}
                                                    </span>
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell>
                                            <Badge variant="secondary" className="font-normal">
                                                {r.categoryName || r.category}
                                            </Badge>
                                        </TableCell>

                                        <TableCell>{r.brandName || r.brand}</TableCell>

                                        <TableCell className="text-right">
                                            ${r.price}
                                        </TableCell>

                                        <TableCell>
                                            {r.unitShortName || r.unitName || r.unit}
                                        </TableCell>

                                        <TableCell className="text-right">
                                            {r.qty}
                                        </TableCell>

                                        <TableCell>
                                            <div className="flex items-center gap-2">
                                                <Avatar className="h-6 w-6">
                                                    <AvatarImage
                                                        src={r.user?.avatar}
                                                        alt={r.user?.name}
                                                    />
                                                    <AvatarFallback>
                                                        {getInitials(r.user?.name || "Unknown")}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex flex-col leading-tight">
                                                    <span className="text-sm">
                                                        {r.user?.name || "Unknown"}
                                                    </span>
                                                    {r.user?.role ? (
                                                        <span className="text-xs text-slate-500 dark:text-slate-400">
                                                            {r.user.role}
                                                        </span>
                                                    ) : null}
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell className="text-right">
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
                                                        onClick={() => {
                                                            setSelectedProduct(r);
                                                            setViewOpen(true);
                                                        }}
                                                    >
                                                        <Eye className="h-4 w-4" /> View
                                                    </DropdownMenuItem>

                                                    {canUpdateProduct && (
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

                                                    {canDeleteProduct && (
                                                        <DropdownMenuItem
                                                            className="gap-2 text-destructive"
                                                            onClick={() =>
                                                                handleDelete(rowId, r.name)
                                                            }
                                                            disabled={deletingId === rowId}
                                                        >
                                                            <Trash2 className="h-4 w-4" />
                                                            {deletingId === rowId
                                                                ? "Deleting..."
                                                                : "Delete"}
                                                        </DropdownMenuItem>
                                                    )}
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </TableCell>
                                    </TableRow>
                                );
                            })
                        )}
                    </TableBody>
                </Table>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center text-sm text-muted-foreground">
                    <span>Row per page:</span>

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
                                        : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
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

            <DynamicViewModal
                open={viewOpen}
                onOpenChange={setViewOpen}
                title="Product details"
                description="Quick view of the product information."
                data={selectedProduct}
                fields={viewFields}
                imageSrc={selectedProduct?.image}
                imageAlt={selectedProduct?.name}
            />

            {canUpdateProduct && (
                <DynamicFormModal
                    open={editOpen}
                    onOpenChange={setEditOpen}
                    title="Edit product"
                    description="Update the product information."
                    initialData={selectedProduct || {}}
                    fields={formFields}
                    onSubmit={handleEditSave}
                />
            )}

            {canCreateProduct && (
                <DynamicFormModal
                    open={addOpen}
                    onOpenChange={setAddOpen}
                    title="Add product"
                    description="Create a new product entry."
                    initialData={{}}
                    fields={formFields}
                    onSubmit={handleAddSave}
                />
            )}

            <Footer />
        </div>
    );
}
