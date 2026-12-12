import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { getSalesList, returnSale, updateSaleStatus } from "@/services/salesService";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";
import { can } from "@/utils/permissions";

export const SALES_VIEW_FIELDS = [
  { key: "invoiceNo", label: "Invoice No" },
  { key: "transactionNo", label: "Transaction No" },
  { key: "customerName", label: "Customer" },
  { key: "store", label: "Store" },
  { key: "warehouse", label: "Warehouse" },
  { key: "itemsCount", label: "No of Products" },
  { key: "grandTotal", label: "Grand Total" },
  { key: "paidAmount", label: "Paid Amount" },
  { key: "dueAmount", label: "Due Amount" },
  { key: "returnCreditTotal", label: "Return Credit" },
  { key: "exchangeChargeTotal", label: "Exchange Charge" },
  { key: "paymentMethods", label: "Payment Method" },
  { key: "paymentStatus", label: "Payment Status" },
  { key: "status", label: "Order Status" },
  { key: "date", label: "Date" },
  { key: "returnReason", label: "Return Reason" },
  { key: "returnedAt", label: "Returned At" },
  { key: "returnedByName", label: "Returned By" },
];

const STATUS_OPTIONS = {
  DRAFT: [
    { label: "Draft", value: "DRAFT" },
    { label: "Hold", value: "HOLD" },
    { label: "Cancelled", value: "CANCELLED" },
    { label: "Void", value: "VOID" },
  ],
  HOLD: [
    { label: "Hold", value: "HOLD" },
    { label: "Draft", value: "DRAFT" },
    { label: "Cancelled", value: "CANCELLED" },
    { label: "Void", value: "VOID" },
  ],
  COMPLETED: [
    { label: "Completed", value: "COMPLETED" },
    { label: "Return and refund", value: "RETURNED" },
  ],
  PARTIALLY_RETURNED: [{ label: "Partially Returned", value: "PARTIALLY_RETURNED" }],
  RETURNED: [{ label: "Returned", value: "RETURNED" }],
  CANCELLED: [{ label: "Cancelled", value: "CANCELLED" }],
  VOID: [{ label: "Void", value: "VOID" }],
};

export const getSalesStatusFormFields = (currentStatus) => [
  {
    name: "status",
    label: "Order Status",
    type: "select",
    required: true,
    placeholder: "Select order status",
    options: (STATUS_OPTIONS[currentStatus] || []).filter(option => option.value === currentStatus || can(option.value === "RETURNED" ? "sales.return" : "sales.status.update")),
  },
  {
    name: "returnReason",
    label: "Return Reason",
    type: "text",
    required: true,
    placeholder: "Why is this sale being returned?",
    showWhen: (form) => form.status === "RETURNED" && currentStatus !== "RETURNED",
  },
];

const formatDate = (value) => {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const money = (value) => Number(value || 0).toFixed(2);

const joinUnique = (items, fallback = "-") => {
  const values = Array.from(new Set(items.filter(Boolean)));
  return values.length ? values.join(", ") : fallback;
};

const mapSaleRow = (item) => {
  const payments = item.payments || [];
  const items = item.items || [];

  return {
    id: item.id,
    invoiceNo: item.invoiceNo || "-",
    transactionNo: item.transactionNo || "-",
    customerName: item.customer?.name || "Walk-in Customer",
    customerPhone: item.customer?.phone || "-",
    store: item.store?.name || "-",
    warehouse: item.warehouse?.name || "-",
    itemsCount: items.reduce((sum, row) => sum + Number(row.quantity || 0), 0),
    productCount: items.length,
    grandTotal: money(item.grandTotal),
    subtotal: money(item.netSubtotal ?? item.subtotal),
    paidAmount: money(item.paidAmount),
    dueAmount: money(item.dueAmount),
    returnCreditTotal: money(item.returnCreditTotal),
    exchangeChargeTotal: money(item.exchangeChargeTotal),
    paymentMethods: joinUnique(payments.map((payment) => payment.paymentMethod)),
    paymentStatus: joinUnique(payments.map((payment) => payment.status)),
    status: item.status || "-",
    date: formatDate(item.createdAt),
    returnReason: item.returnReason || "-",
    returnedAt: item.returnedAt ? formatDate(item.returnedAt) : "-",
    returnedByName: item.returnedBy?.fullName || "-",
    raw: item,
  };
};

export function useSalesPage({ endpoint }) {
  const { formatMoney } = useCurrency();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentStatus, setPaymentStatus] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    grandTotal: 0,
    paidAmount: 0,
    dueAmount: 0,
  });

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const requestIdRef = useRef(0);
  const [selectedIds, setSelectedIds] = useState([]);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const loadRows = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);

      const data = await getSalesList(endpoint, {
        search,
        page,
        limit: rowsPerPage,
        ...(status !== "all" && { status }),
        ...(paymentStatus !== "all" && { paymentStatus }),
        ...(paymentMethod !== "all" && { paymentMethod }),
        ...(startDate && { startDate: startDate.toISOString?.() || startDate }),
        ...(endDate && { endDate: endDate.toISOString?.() || endDate }),
      });

      if (requestId !== requestIdRef.current) return;
      setRows((data.sales || []).map(mapSaleRow));
      setPagination({
        total: Number(data?.pagination?.total || 0),
        totalPages: Math.max(1, Number(data?.pagination?.totalPages || 1)),
      });
      setSummary(
        data.summary || {
          totalOrders: 0,
          grandTotal: 0,
          paidAmount: 0,
          dueAmount: 0,
        }
      );
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      console.error("Failed to load sales page", error);
      setRows([]);
      setPagination({ total: 0, totalPages: 1 });
      setSummary({
        totalOrders: 0,
        grandTotal: 0,
        paidAmount: 0,
        dueAmount: 0,
      });
      appToast.error(error?.response?.data?.message || "Failed to load sales page");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [endpoint, search, status, paymentStatus, paymentMethod, startDate, endDate, page, rowsPerPage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRows();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadRows]);

  useEffect(() => {
    setPage(1);
  }, [search, status, paymentStatus, paymentMethod, startDate, endDate, rowsPerPage]);

  const filtered = rows;
  const totalPages = pagination.totalPages;
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = rows;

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

  const currentPageIds = paginatedRows.map((item) => item.id);
  const allSelectedOnPage =
    currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.includes(id));
  const someSelectedOnPage =
    currentPageIds.some((id) => selectedIds.includes(id)) && !allSelectedOnPage;

  const handleToggleAllOnPage = (checked) => {
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...currentPageIds])));
    } else {
      const pageSet = new Set(currentPageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    }
  };

  const handleToggleRow = (id, checked) => {
    setSelectedIds((prev) => {
      if (checked) {
        if (prev.includes(id)) return prev;
        return [...prev, id];
      }

      return prev.filter((item) => item !== id);
    });
  };

  const fetchAllFilteredSales = async () => {
    const pageSize = 100;
    const baseParams = {
      search,
      ...(status !== "all" && { status }),
      ...(paymentStatus !== "all" && { paymentStatus }),
      ...(paymentMethod !== "all" && { paymentMethod }),
      ...(startDate && { startDate: startDate.toISOString?.() || startDate }),
      ...(endDate && { endDate: endDate.toISOString?.() || endDate }),
    };
    const first = await getSalesList(endpoint, { ...baseParams, page: 1, limit: pageSize });
    const allRows = [...(first.sales || [])];
    const totalExportPages = Math.max(1, Number(first?.pagination?.totalPages || 1));
    const concurrency = 4;

    for (let startPage = 2; startPage <= totalExportPages; startPage += concurrency) {
      const pages = Array.from(
        { length: Math.min(concurrency, totalExportPages - startPage + 1) },
        (_, index) => startPage + index
      );
      const results = await Promise.all(
        pages.map((targetPage) =>
          getSalesList(endpoint, { ...baseParams, page: targetPage, limit: pageSize })
        )
      );
      results.forEach((result) => allRows.push(...(result.sales || [])));
    }

    return allRows.map(mapSaleRow);
  };

  const handleEditSave = async (updated) => {
    if (!can("sales.view")) return;
    try {
      if (!selectedItem?.id) return;
      const isNewReturn = updated.status === "RETURNED" && selectedItem.status !== "RETURNED";
      if (!can(isNewReturn ? "sales.return" : "sales.status.update")) return;
      const reason = String(updated.returnReason || "").trim();

      if (isNewReturn && (reason.length < 3 || reason.length > 500)) {
        appToast.error("Return reason must be between 3 and 500 characters");
        return;
      }

      const sale = isNewReturn
        ? await returnSale(selectedItem.id, { reason })
        : await updateSaleStatus(selectedItem.id, { status: updated.status });
      if (!can("sales.view") || !can(isNewReturn ? "sales.return" : "sales.status.update")) return;
      const mapped = mapSaleRow(sale);
      setRows((prev) => prev.map((item) => (item.id === selectedItem.id ? mapped : item)));
      appToast.info(
        isNewReturn
          ? "Sale returned; inventory and payment records were reconciled"
          : "Sale status updated successfully"
      );
      setEditOpen(false);
      await loadRows();
    } catch (error) {
      console.error("Failed to update sale status", error);
      appToast.error(error?.response?.data?.message || "Failed to update sale status");
    }
  };

  const handleRefresh = () => {
    setSearch("");
    setStatus("all");
    setPaymentStatus("all");
    setPaymentMethod("all");
    setDateRange([null, null]);
    setPage(1);
  };

  const handleExportPdf = async () => {
    const exportItems = await fetchAllFilteredSales();
    const { jsPDF, autoTable } = await loadPdfLibraries();
    const doc = new jsPDF();
    const tableColumn = [
      "Invoice",
      "Transaction",
      "Customer",
      "Items",
      "Grand Total",
      "Paid",
      "Due",
      "Status",
      "Date",
    ];
    const tableRows = exportItems.map((item) => [
      item.invoiceNo,
      item.transactionNo,
      item.customerName,
      item.itemsCount,
      formatMoney(item.grandTotal),
      formatMoney(item.paidAmount),
      formatMoney(item.dueAmount),
      item.status,
      item.date,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 20,
    });

    doc.text(`Sales Export (${exportItems.length} items)`, 14, 15);
    doc.save("sales-export.pdf");
  };

  const handleExportXls = async () => {
    const exportItems = await fetchAllFilteredSales();
    const data = exportItems.map((item) => ({
      Invoice: item.invoiceNo,
      Transaction: item.transactionNo,
      Customer: item.customerName,
      Items: item.itemsCount,
      GrandTotal: formatMoney(item.grandTotal),
      Paid: formatMoney(item.paidAmount),
      Due: formatMoney(item.dueAmount),
      PaymentMethod: item.paymentMethods,
      PaymentStatus: item.paymentStatus,
      Status: item.status,
      Date: item.date,
    }));

    const XLSX = await loadSpreadsheetLibrary();
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Sales");
    XLSX.writeFile(workbook, "sales-export.xlsx");
  };

  return {
    search,
    setSearch,
    status,
    setStatus,
    paymentStatus,
    setPaymentStatus,
    paymentMethod,
    setPaymentMethod,
    dateRange,
    setDateRange,
    startDate,
    endDate,

    loading,
    filtered,
    summary,

    rowsPerPage,
    setRowsPerPage,
    page,
    setPage,
    totalPages,
    currentPage,
    paginatedRows,
    pageItems,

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
  };
}
