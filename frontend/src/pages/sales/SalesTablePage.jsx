import React, { useMemo, useState } from "react";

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
  MoreHorizontal,
  Search,
  Loader2,
  Edit,
  Eye,
  RefreshCcw,
  Printer,
  ReceiptText,
  ArrowLeftRight,
} from "lucide-react";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ExportsButtons from "@/components/ui/ExportsButtons";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import ReturnExchangeModal from "./ReturnExchangeModal";

import {
  useSalesPage,
  SALES_VIEW_FIELDS,
  getSalesStatusFormFields,
} from "./logic/useSalesPage";
import { useCurrency } from "@/context/CurrencyContext";
import { can } from "@/utils/permissions";
import { printSaleDocument } from "@/lib/printTemplates";

function SummaryCard({ label, value }) {
  return (
    <div className="rounded-md border bg-white p-4 shadow-sm dark:bg-slate-800">
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
    </div>
  );
}

export default function SalesTablePage({
  title,
  breadcrumbLabel,
  endpoint,
  fixedStatusFilter = false,
  hidePaymentMethodFilter = false,
  enableReturnExchange = false,
}) {
  const {
    search,
    setSearch,
    status,
    setStatus,
    paymentStatus,
    setPaymentStatus,
    paymentMethod,
    setPaymentMethod,
    startDate,
    endDate,
    setDateRange,

    loading,
    filtered,
    summary,

    rowsPerPage,
    setRowsPerPage,
    currentPage,
    totalPages,
    paginatedRows,
    pageItems,
    setPage,

    selectedIds,
    allSelectedOnPage,
    someSelectedOnPage,
    handleToggleAllOnPage,
    handleToggleRow,

    selectedItem,
    setSelectedItem,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,

    handleEditSave,
    handleRefresh,
    handleExportPdf,
    handleExportXls,
  } = useSalesPage({ endpoint });

  const { formatMoney } = useCurrency();
  const canUpdateSale = can("sales.status.update");
  const canReturnSale = can("sales.return");
  const [returnExchangeOpen, setReturnExchangeOpen] = useState(false);
  const moneyViewFields = useMemo(
    () => SALES_VIEW_FIELDS.map((field) =>
      ["grandTotal", "subtotal", "paidAmount", "dueAmount"].includes(field.key)
        ? { ...field, render: (value) => formatMoney(value) }
        : field
    ),
    [formatMoney]
  );
  const statusFormFields = useMemo(
    () => getSalesStatusFormFields(selectedItem?.status),
    [selectedItem?.status, canReturnSale, canUpdateSale]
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

      <div className="flex">
        <ProductHeader
          title={title}
          breadcrumbs={[
            { label: "Dashboard" },
            { label: breadcrumbLabel || title, active: true },
          ]}
        />

        <div className="flex gap-2">
          <ExportsButtons
            onExportPdf={handleExportPdf}
            onExportXls={handleExportXls}
            onRefresh={handleRefresh}
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleRefresh}
            className="mt-2.5 h-10 cursor-pointer gap-2"
          >
            <RefreshCcw className="h-4 w-4" />
            Refresh
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <SummaryCard label="Total Orders" value={summary.totalOrders || 0} />
        <SummaryCard label="Grand Total" value={formatMoney(summary.grandTotal)} />
        <SummaryCard label="Paid Amount" value={formatMoney(summary.paidAmount)} />
        <SummaryCard label="Due Amount" value={formatMoney(summary.dueAmount)} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-800">
        <div className="flex w-full flex-1 items-center gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search invoice, transaction, customer"
              className="bg-slate-100 pl-8 dark:bg-slate-900"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="ml-auto flex gap-3">
            {!fixedStatusFilter && (
              <Select
                value={status}
                onValueChange={(value) => {
                  setStatus(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-42.5 dark:bg-slate-900">
                  <SelectValue placeholder="Order Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  <SelectItem value="COMPLETED">Completed</SelectItem>
                  <SelectItem value="DRAFT">Draft</SelectItem>
                  <SelectItem value="HOLD">Hold</SelectItem>
                  <SelectItem value="PARTIALLY_RETURNED">Partially Returned</SelectItem>
                  <SelectItem value="RETURNED">Returned</SelectItem>
                  <SelectItem value="CANCELLED">Cancelled</SelectItem>
                  <SelectItem value="VOID">Void</SelectItem>
                </SelectContent>
              </Select>
            )}

            <Select
              value={paymentStatus}
              onValueChange={(value) => {
                setPaymentStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-42.5 dark:bg-slate-900">
                <SelectValue placeholder="Payment Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payments</SelectItem>
                <SelectItem value="PAID">Paid</SelectItem>
                <SelectItem value="PENDING">Pending</SelectItem>
                <SelectItem value="PARTIAL">Partial</SelectItem>
                <SelectItem value="REFUNDED">Refunded</SelectItem>
                <SelectItem value="FAILED">Failed</SelectItem>
                <SelectItem value="OVERDUE">Overdue</SelectItem>
              </SelectContent>
            </Select>

            {!hidePaymentMethodFilter && (
              <Select
                value={paymentMethod}
                onValueChange={(value) => {
                  setPaymentMethod(value);
                  setPage(1);
                }}
              >
                <SelectTrigger className="w-42.5 dark:bg-slate-900">
                  <SelectValue placeholder="Method" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Methods</SelectItem>
                  <SelectItem value="CASH">Cash</SelectItem>
                  <SelectItem value="CARD">Card</SelectItem>
                  <SelectItem value="BKASH">Bkash</SelectItem>
                  <SelectItem value="NAGAD">Nagad</SelectItem>
                  <SelectItem value="BANK">Bank</SelectItem>
                  <SelectItem value="GIFT_CARD">Gift Card</SelectItem>
                  <SelectItem value="MULTIPLE">Multiple</SelectItem>
                </SelectContent>
              </Select>
            )}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-md border">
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
              <TableHead>Invoice</TableHead>
              <TableHead>Transaction</TableHead>
              <TableHead>Customer</TableHead>
              <TableHead>Items</TableHead>
              <TableHead>Grand Total</TableHead>
              <TableHead>Paid</TableHead>
              <TableHead>Due</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Payment</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={12} className="h-24 text-center">
                  <div className="inline-flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading sales data…
                  </div>
                </TableCell>
              </TableRow>
            ) : filtered.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={12}
                  className="h-24 text-center text-muted-foreground"
                >
                  No records found
                </TableCell>
              </TableRow>
            ) : (
              paginatedRows.map((r) => (
                <TableRow key={r.id}>
                  <TableCell>
                    <Checkbox
                      aria-label={`Select ${r.invoiceNo}`}
                      checked={selectedIds.includes(r.id)}
                      onCheckedChange={(checked) => handleToggleRow(r.id, checked)}
                    />
                  </TableCell>
                  <TableCell className="font-medium">{r.invoiceNo}</TableCell>
                  <TableCell>{r.transactionNo}</TableCell>
                  <TableCell>{r.customerName}</TableCell>
                  <TableCell>{r.itemsCount}</TableCell>
                  <TableCell>{formatMoney(r.grandTotal)}</TableCell>
                  <TableCell>{formatMoney(r.paidAmount)}</TableCell>
                  <TableCell>{formatMoney(r.dueAmount)}</TableCell>
                  <TableCell>{r.status}</TableCell>
                  <TableCell>{r.paymentMethods}</TableCell>
                  <TableCell>{r.date}</TableCell>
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
                        {canReturnSale && enableReturnExchange &&
                          ["COMPLETED", "PARTIALLY_RETURNED"].includes(r.status) && (
                            <DropdownMenuItem
                              className="gap-2"
                              onClick={() => {
                                setSelectedItem(r);
                                setReturnExchangeOpen(true);
                              }}
                            >
                              <ArrowLeftRight className="h-4 w-4" /> Return / Exchange
                            </DropdownMenuItem>
                          )}
                        {(canUpdateSale || (canReturnSale && r.status === "COMPLETED")) && !["PARTIALLY_RETURNED", "RETURNED", "CANCELLED", "VOID"].includes(r.status) && (
                          <DropdownMenuItem
                            className="gap-2"
                            onClick={() => {
                              setSelectedItem(r);
                              setEditOpen(true);
                            }}
                          >
                            <Edit className="h-4 w-4" /> Update Status
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem
                          className="gap-2"
                          onClick={() => printSaleDocument(r.raw || r, { format: "invoice", formatMoney })}
                        >
                          <Printer className="h-4 w-4" /> Print Invoice
                        </DropdownMenuItem>
                        <DropdownMenuItem
                          className="gap-2"
                          onClick={() => printSaleDocument(r.raw || r, { format: "receipt", formatMoney })}
                        >
                          <ReceiptText className="h-4 w-4" /> Print Receipt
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
                …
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

      <ReturnExchangeModal
        open={canReturnSale && returnExchangeOpen}
        onOpenChange={setReturnExchangeOpen}
        sale={selectedItem?.raw || selectedItem}
        onCompleted={handleRefresh}
      />

      <DynamicViewModal
        open={viewOpen}
        onOpenChange={setViewOpen}
        title={`${title} details`}
        description="Quick view of the selected sales record."
        data={selectedItem}
        fields={moneyViewFields}
      />

      <DynamicFormModal
        open={(canUpdateSale || (canReturnSale && selectedItem?.status === "COMPLETED")) && editOpen}
        onOpenChange={setEditOpen}
        title="Update sale status"
        description="Completed returns safely restore stock, refund payment records and reconcile applied promotions."
        initialData={selectedItem || {}}
        fields={statusFormFields}
        onSubmit={handleEditSave}
      />

      <Footer />
    </div>
  );
}
