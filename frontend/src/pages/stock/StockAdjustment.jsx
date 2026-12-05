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
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";

import {
  Edit,
  Eye,
  Loader2,
  MoreHorizontal,
  PlusCircle,
  Search,
  Trash2,
} from "lucide-react";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ExportsButtons from "@/components/ui/ExportsButtons";
import ButtonComponent from "@/components/ui/ChangeButton";
import { hasPermission } from "@/utils/permissions";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import DynamicViewModal from "@/components/common/DynamicViewModal";

import {
  ADJUSTMENT_TYPES,
  getStockAdjustmentInitialData,
  STOCK_ADJUSTMENT_VIEW_FIELDS,
  useStockAdjustment,
} from "./logic/useStockAdjustment";

export { STOCK_ADJUSTMENT_VIEW_FIELDS };

const ProductImage = ({ src, name }) => {
  const [failed, setFailed] = React.useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={name}
        className="h-7 w-7 object-contain"
        loading="lazy"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span className="text-xs font-semibold text-slate-600">
      {name?.slice(0, 2)?.toUpperCase() || "PR"}
    </span>
  );
};

const SummaryCard = ({ label, value, tone = "slate" }) => {
  const toneClasses = {
    slate: "border-slate-200 bg-slate-50 text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100",
    blue: "border-blue-200 bg-blue-50 text-blue-700 dark:border-blue-900 dark:bg-blue-950 dark:text-blue-200",
    red: "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-200",
    amber: "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950 dark:text-amber-200",
    green: "border-green-200 bg-green-50 text-green-700 dark:border-green-900 dark:bg-green-950 dark:text-green-200",
  };

  return (
    <div className={`rounded-lg border p-4 ${toneClasses[tone]}`}>
      <p className="text-xs font-medium uppercase tracking-wide opacity-75">
        {label}
      </p>
      <p className="mt-2 text-2xl font-bold">{value}</p>
    </div>
  );
};

const getTypeClass = (type) => {
  if (type === "Increase") return "bg-green-100 text-green-700";
  if (type === "Damage") return "bg-orange-100 text-orange-700";
  if (type === "Expired") return "bg-purple-100 text-purple-700";
  return "bg-red-100 text-red-700";
};

const getQuantityClass = (signedQuantity) =>
  Number(signedQuantity) >= 0
    ? "text-green-600 dark:text-green-400"
    : "text-red-600 dark:text-red-400";

export default function StockAdjustment() {
  const {
    search,
    setSearch,
    warehouse,
    setWarehouse,
    store,
    setStore,
    type,
    setType,
    setDateRange,
    startDate,
    endDate,

    options,
    optionsLoading,
    summary,
    loading,
    saving,
    paginatedRows,

    rowsPerPage,
    setRowsPerPage,
    setPage,
    currentPage,
    totalPages,
    pagination,
    pageItems,

    selectedIds,
    allSelectedOnPage,
    someSelectedOnPage,
    handleToggleAllOnPage,
    handleToggleRow,

    selectedItem,
    setSelectedItem,
    addOpen,
    setAddOpen,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,

    viewFields,
    adjustmentFormFields,
    handleEditSave,
    handleAddSave,
    handleDelete,
    deletingId,

    handleExportPdf,
    handleExportXls,
    handleRefresh,
  } = useStockAdjustment();
  const canUpdate = hasPermission("stock.adjustments.update");
  const canDelete = hasPermission("stock.adjustments.delete");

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

      <div className="flex flex-wrap items-start justify-between gap-3">
        <ProductHeader
          title="Stock Adjustment"
          breadcrumbs={[
            { label: "Dashboard" },
            { label: "Stock Adjustment", active: true },
          ]}
        />

        <div className="flex gap-2">
          <ExportsButtons
            onExportPdf={handleExportPdf}
            onExportXls={handleExportXls}
            onRefresh={handleRefresh}
          />

          <ButtonComponent
            title="Add Adjustment"
            permission="stock.adjustments.create"
            icon={<PlusCircle className="mr-2 h-4 w-4" />}
            onClick={() => {
              setSelectedItem(null);
              setAddOpen(true);
            }}
            className="mt-2.5 bg-[#0b5ed7] text-white hover:bg-[#0a58ca]"
          />
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard
          label="Adjustments"
          value={summary.totalAdjustments}
        />
        <SummaryCard
          label="Stock Added"
          value={`+${summary.increaseQuantity}`}
          tone="green"
        />
        <SummaryCard
          label="Stock Reduced"
          value={`-${summary.decreaseQuantity}`}
          tone="red"
        />
        <SummaryCard
          label="Damage / Expired"
          value={summary.damageQuantity + summary.expiredQuantity}
          tone="amber"
        />
        <SummaryCard
          label="Net Change"
          value={`${summary.netQuantity >= 0 ? "+" : ""}${summary.netQuantity}`}
          tone="blue"
        />
      </div>

      <div className="rounded-md border bg-white dark:bg-slate-800">
        <div className="flex w-full flex-wrap items-center gap-2 p-3">
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search product, SKU, batch or reason"
              className="bg-slate-100 pl-8 dark:bg-slate-900"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <Select
            value={warehouse}
            onValueChange={(value) => {
              setWarehouse(value);
              setPage(1);
            }}
            disabled={optionsLoading}
          >
            <SelectTrigger className="w-[190px] dark:bg-slate-900">
              <SelectValue placeholder="Warehouse" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Warehouses</SelectItem>
              {options.warehouses.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={store}
            onValueChange={(value) => {
              setStore(value);
              setPage(1);
            }}
            disabled={optionsLoading}
          >
            <SelectTrigger className="w-[180px] dark:bg-slate-900">
              <SelectValue placeholder="Store" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Stores</SelectItem>
              {options.stores.map((item) => (
                <SelectItem key={item.id} value={item.id}>
                  {item.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Select
            value={type}
            onValueChange={(value) => {
              setType(value);
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[170px] dark:bg-slate-900">
              <SelectValue placeholder="Adjustment Type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              {ADJUSTMENT_TYPES.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-200 dark:bg-slate-900">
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
                <TableHead>Product</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Warehouse</TableHead>
                <TableHead>Store</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Qty</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Created By</TableHead>
                <TableHead>Reason</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={11} className="h-28 text-center">
                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading stock adjustments…
                    </div>
                  </TableCell>
                </TableRow>
              ) : paginatedRows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={11}
                    className="h-28 text-center text-muted-foreground"
                  >
                    No stock adjustments found
                  </TableCell>
                </TableRow>
              ) : (
                paginatedRows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Select ${row.name}`}
                        checked={selectedIds.includes(row.id)}
                        onCheckedChange={(checked) =>
                          handleToggleRow(row.id, Boolean(checked))
                        }
                      />
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 items-center justify-center rounded bg-slate-100">
                          <ProductImage src={row.image} name={row.name} />
                        </div>
                        <div>
                          <p className="font-medium">{row.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {row.sku}
                          </p>
                        </div>
                      </div>
                    </TableCell>

                    <TableCell>{row.batchNo}</TableCell>
                    <TableCell>{row.warehouse}</TableCell>
                    <TableCell>{row.store}</TableCell>

                    <TableCell>
                      <span
                        className={`inline-flex min-w-24 items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${getTypeClass(row.type)}`}
                      >
                        {row.type}
                      </span>
                    </TableCell>

                    <TableCell
                      className={`font-semibold ${getQuantityClass(row.signedQuantity)}`}
                    >
                      {row.signedQuantity >= 0 ? "+" : ""}
                      {row.signedQuantity}
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      {row.formattedDate}
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="h-7 w-7">
                          <AvatarImage src={row.personImg} alt={row.person} />
                          <AvatarFallback>
                            {row.person
                              .split(/\s+|@/)
                              .filter(Boolean)
                              .map((part) => part[0])
                              .join("")
                              .slice(0, 2)
                              .toUpperCase() || "UN"}
                          </AvatarFallback>
                        </Avatar>
                        <div className="leading-tight">
                          <p className="text-sm">{row.person}</p>
                          {row.personRole ? (
                            <p className="text-xs text-muted-foreground">
                              {row.personRole}
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </TableCell>

                    <TableCell className="max-w-[220px] truncate">
                      {row.reason}
                    </TableCell>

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
                              setSelectedItem(row);
                              setViewOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4" /> View
                          </DropdownMenuItem>

                          {canUpdate && (
                            <DropdownMenuItem
                              className="gap-2"
                              onClick={() => {
                                setSelectedItem(row);
                                setEditOpen(true);
                              }}
                            >
                              <Edit className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                          )}

                          {canDelete && (
                            <DropdownMenuItem
                              className="gap-2 text-destructive"
                              disabled={deletingId === row.id}
                              onClick={() => handleDelete(row)}
                            >
                              {deletingId === row.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                              {deletingId === row.id
                                ? "Reversing..."
                                : "Reverse & Delete"}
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
                  <SelectItem key={value} value={String(value)}>
                    {value}
                  </SelectItem>
                ))}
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
              disabled={currentPage <= 1 || loading}
              onClick={() => setPage((previous) => Math.max(1, previous - 1))}
            >
              Prev
            </Button>

            {pageItems.map((item) =>
              typeof item === "number" ? (
                <Button
                  key={item}
                  size="sm"
                  className={
                    item === currentPage
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
                  }
                  disabled={loading}
                  onClick={() => setPage(item)}
                >
                  {item}
                </Button>
              ) : (
                <Button key={item} variant="ghost" size="sm" disabled>
                  …
                </Button>
              )
            )}

            <Button
              variant="ghost"
              size="sm"
              disabled={currentPage >= totalPages || loading}
              onClick={() =>
                setPage((previous) => Math.min(totalPages, previous + 1))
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
        title="Stock Adjustment Details"
        description="Complete stock adjustment and audit information."
        data={selectedItem}
        fields={viewFields}
        imageSrc={selectedItem?.image}
        imageAlt={selectedItem?.name}
      />

      <DynamicFormModal
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Stock Adjustment"
        description="Adjust product or batch stock with a recorded reason."
        initialData={getStockAdjustmentInitialData()}
        fields={adjustmentFormFields}
        onSubmit={handleAddSave}
      />

      <DynamicFormModal
        open={editOpen}
        onOpenChange={setEditOpen}
        title="Edit Stock Adjustment"
        description="The original stock effect will be reversed before the update is applied."
        initialData={getStockAdjustmentInitialData(selectedItem)}
        fields={adjustmentFormFields}
        onSubmit={handleEditSave}
      />

      {saving && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/20">
          <div className="flex items-center gap-2 rounded-lg bg-white px-4 py-3 text-sm shadow-lg dark:bg-slate-900">
            <Loader2 className="h-4 w-4 animate-spin" />
            Saving stock adjustment…
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
