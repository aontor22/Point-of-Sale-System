import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createPurchaseOrder,
  deletePurchaseOrder,
  getPurchaseOrderOptions,
  getPurchaseOrders,
  updatePurchaseOrder,
} from "@/services/purchaseService";
import { can } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const dateInputValue = (value) => {
  if (!value || value === "-") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toISOString().slice(0, 10);
};

const toApiDate = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
};

const toTitle = (value = "") =>
  String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const mapOrderRow = (item = {}) => ({
  id: item.id || item.prID,
  prID: item.prID || item.id,
  prCode: item.prCode || item.orderNo || "-",
  prSupplierId: item.prSupplierId || item.supplierId || "",
  prSupplier: item.prSupplier || item.supplier?.name || "-",
  prOrderDate: formatDate(item.prOrderDate || item.orderDate),
  prOrderDateRaw: dateInputValue(item.prOrderDate || item.orderDate),
  prExpectedDelivery: formatDate(
    item.prExpectedDelivery || item.expectedDelivery
  ),
  prExpectedDeliveryRaw: dateInputValue(
    item.prExpectedDelivery || item.expectedDelivery
  ),
  prTotalItems: Number(item.prTotalItems ?? item.totalItems ?? 0),
  prTotalAmount: Number(item.prTotalAmount ?? item.totalAmount ?? 0),
  prPriority: toTitle(item.prPriority || item.priority || "MEDIUM"),
  prStatus: toTitle(item.prStatus || item.status || "DRAFT"),
  prCreatedBy: item.prCreatedBy || item.createdBy || null,
  raw: item.raw || item,
});

const toApiPayload = (data = {}) => ({
  orderNo: String(data.prCode || "").trim() || undefined,
  supplierId: data.prSupplierId || data.prSupplier || null,
  orderDate: data.prOrderDateRaw || data.prOrderDate || undefined,
  expectedDelivery:
    data.prExpectedDeliveryRaw || data.prExpectedDelivery || null,
  totalItems: Math.max(0, Number(data.prTotalItems || 0)),
  totalAmount: Math.max(0, Number(data.prTotalAmount || 0)),
  priority: String(data.prPriority || "MEDIUM").toUpperCase(),
  status: String(data.prStatus || "DRAFT")
    .toUpperCase()
    .replace(/\s+/g, "_"),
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

export default function usePurchasesOrder() {
  const { formatMoney } = useCurrency();
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [priority, setPriority] = useState("all");
  const [loading, setLoading] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [dateRange, setDateRange] = useState([null, null]);
  const [deletingId, setDeletingId] = useState(null);
  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState({ suppliers: [] });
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
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  const requestSequence = useRef(0);
  const [startDate, endDate] = dateRange;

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
        const data = await getPurchaseOrderOptions();
        if (!active) return;
        setOptions({
          suppliers: Array.isArray(data?.suppliers) ? data.suppliers : [],
        });
      } catch (error) {
        console.error("Failed to load purchase order options", error);
        if (active) {
          appToast.error(
            error?.response?.data?.message || "Failed to load suppliers."
          );
        }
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
        search: debouncedSearch || undefined,
        page,
        limit: rowsPerPage,
        ...(category !== "all" && { supplierId: category }),
        ...(status !== "all" && { status }),
        ...(priority !== "all" && { priority }),
        ...(startDate && { startDate: toApiDate(startDate) }),
        ...(endDate && { endDate: toApiDate(endDate) }),
      });

      if (requestId !== requestSequence.current) return;

      const nextRows = (data?.rows || data?.orders || []).map(mapOrderRow);
      const nextPagination = data?.pagination || {};

      setRows(nextRows);
      setSummary((previous) => ({
        ...previous,
        ...(data?.summary || {}),
      }));
      setPagination({
        total: Number(nextPagination.total || 0),
        page: Number(nextPagination.page || page),
        limit: Number(nextPagination.limit || rowsPerPage),
        totalPages: Math.max(1, Number(nextPagination.totalPages || 1)),
      });
      setSelectedIds((previous) =>
        previous.filter((id) => nextRows.some((row) => row.prID === id))
      );
    } catch (error) {
      if (requestId !== requestSequence.current) return;
      console.error("Failed to load purchase orders", error);
      setRows([]);
      appToast.error(
        error?.response?.data?.message || "Failed to load purchase orders."
      );
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
      }
    }
  }, [
    category,
    debouncedSearch,
    endDate,
    page,
    priority,
    rowsPerPage,
    startDate,
    status,
  ]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const filtered = rows;
  const paginatedRows = rows;

  const totalOrders = Number(summary.totalOrders ?? pagination.total);
  const activeOrders = Number(summary.activeOrders ?? 0);
  const draftOrders = Number(summary.draftOrders ?? 0);
  const pendingApproval = Number(summary.pendingApproval ?? 0);
  const approvedOrders = Number(summary.approvedOrders ?? 0);
  const totalValue = Number(summary.totalValue ?? 0);

  const totalPages = Math.max(1, pagination.totalPages);
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => makePageList(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const currentPageIds = paginatedRows.map((row) => row.prID);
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

    const pageSet = new Set(currentPageIds);
    setSelectedIds((previous) =>
      previous.filter((id) => !pageSet.has(id))
    );
  };

  const handleToggleRow = (id, checked) => {
    setSelectedIds((previous) =>
      checked
        ? Array.from(new Set([...previous, id]))
        : previous.filter((item) => item !== id)
    );
  };

  const validateForm = (data = {}) => {
    if (!data.prSupplierId) {
      appToast.error("Supplier is required");
      return false;
    }

    if (!data.prOrderDateRaw && !data.prOrderDate) {
      appToast.error("Order date is required");
      return false;
    }

    if (Number(data.prTotalItems || 0) < 0) {
      appToast.error("Total items cannot be negative");
      return false;
    }

    if (Number(data.prTotalAmount || 0) < 0) {
      appToast.error("Total amount cannot be negative");
      return false;
    }

    const orderDate = data.prOrderDateRaw || data.prOrderDate;
    const expectedDelivery =
      data.prExpectedDeliveryRaw || data.prExpectedDelivery;

    if (
      expectedDelivery &&
      orderDate &&
      new Date(expectedDelivery) < new Date(orderDate)
    ) {
      appToast.error("Expected delivery cannot be before the order date");
      return false;
    }

    return true;
  };

  const handleEditSave = async (updated) => {
    if (!can("purchases.orders.update")) { appToast.error("Permission denied"); return; }
    if (!selectedProduct?.id || !validateForm(updated)) return;

    try {
      await updatePurchaseOrder(selectedProduct.id, toApiPayload(updated));
      appToast.success("Purchase order updated successfully");
      setEditOpen(false);
      setSelectedProduct(null);
      await loadOrders();
    } catch (error) {
      console.error("Update purchase order failed", error);
      appToast.error(
        error?.response?.data?.message || "Failed to update purchase order."
      );
    }
  };

  const handleAddSave = async (data) => {
    if (!can("purchases.orders.create")) { appToast.error("Permission denied"); return; }
    if (!validateForm(data)) return;

    try {
      await createPurchaseOrder(toApiPayload(data));
      appToast.success("Purchase order created successfully");
      setAddOpen(false);

      if (page === 1) {
        await loadOrders();
      } else {
        setPage(1);
      }
    } catch (error) {
      console.error("Create purchase order failed", error);
      appToast.error(
        error?.response?.data?.message || "Failed to create purchase order."
      );
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    if (!can("purchases.orders.delete")) { appToast.error("Permission denied"); return; }
    const ok = window.confirm(
      labelForConfirm
        ? `Are you sure you want to delete "${labelForConfirm}"?`
        : "Are you sure you want to delete this item?"
    );
    if (!ok) return;
    if (!can("purchases.orders.delete")) return;

    try {
      setDeletingId(rowId);
      await deletePurchaseOrder(rowId);
      appToast.success("Purchase order deleted successfully");

      if (rows.length === 1 && page > 1) {
        setPage((previous) => Math.max(1, previous - 1));
      } else {
        await loadOrders();
      }
    } catch (error) {
      console.error("Delete purchase order failed", error);
      appToast.error(
        error?.response?.data?.message || "Failed to delete purchase order."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const exportRows = paginatedRows.map((item) => ({
    OrderID: item.prCode,
    Supplier: item.prSupplier,
    OrderDate: item.prOrderDate,
    ExpectedDelivery: item.prExpectedDelivery,
    TotalItems: item.prTotalItems,
    TotalAmount: formatMoney(item.prTotalAmount),
    Priority: item.prPriority,
    Status: item.prStatus,
    CreatedBy:
      item.prCreatedBy?.name || item.prCreatedBy?.fullName || "-",
  }));

  const ensureRowsForExport = () => {
    if (exportRows.length) return true;
    appToast.error("No purchase orders available to export");
    return false;
  };

  const handleExportCurrentCsv = async () => {
    if (!ensureRowsForExport()) return;
    const XLSX = await loadSpreadsheetLibrary();
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `purchase_order_page_${currentPage}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = async () => {
    if (!ensureRowsForExport()) return;
    const { jsPDF, autoTable } = await loadPdfLibraries();
    const doc = new jsPDF();
    autoTable(doc, {
      head: [
        [
          "Order ID",
          "Supplier",
          "Order Date",
          "Expected Delivery",
          "Total Items",
          "Total Amount",
          "Priority",
          "Status",
          "Created By",
        ],
      ],
      body: exportRows.map((item) => Object.values(item)),
      startY: 20,
    });
    doc.text(`Purchase Order Export - Page ${currentPage}`, 14, 15);
    doc.save(`purchase_order_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = async () => {
    if (!ensureRowsForExport()) return;
    const XLSX = await loadSpreadsheetLibrary();
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Purchase_Order_Page");
    XLSX.writeFile(workbook, `purchase_order_page_${currentPage}.xlsx`);
  };

  return {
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
    rows,
    setRows,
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
    page,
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
  };
}
