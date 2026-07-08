import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  createPurchaseOrder,
  deletePurchaseOrder,
  getPurchaseOptions,
  getPurchaseOrders,
  updatePurchaseOrder,
} from "@/services/purchaseService";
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

const toTitle = (value = "") =>
  String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const mapOrderRow = (item) => ({
  id: item.id,
  prID: item.prID || item.id,
  prCode: item.prCode || item.orderNo || "-",
  prSupplierId: item.prSupplierId || item.supplierId || "",
  prSupplier: item.prSupplier || item.supplier?.name || "-",
  prOrderDate: formatDate(item.prOrderDate || item.orderDate),
  prOrderDateRaw: dateInputValue(item.prOrderDate || item.orderDate),
  prExpectedDelivery: formatDate(item.prExpectedDelivery || item.expectedDelivery),
  prExpectedDeliveryRaw: dateInputValue(item.prExpectedDelivery || item.expectedDelivery),
  prTotalItems: Number(item.prTotalItems || item.totalItems || 0),
  prTotalAmount: Number(item.prTotalAmount || item.totalAmount || 0),
  prPriority: toTitle(item.prPriority || item.priority || "MEDIUM"),
  prStatus: toTitle(item.prStatus || item.status || "DRAFT"),
  prCreatedBy: item.prCreatedBy || item.createdBy || null,
  raw: item.raw || item,
});

const toApiPayload = (data = {}) => ({
  orderNo: data.prCode,
  supplierId: data.prSupplierId || data.prSupplier || null,
  orderDate: data.prOrderDateRaw || data.prOrderDate || null,
  expectedDelivery: data.prExpectedDeliveryRaw || data.prExpectedDelivery || null,
  totalItems: Number(data.prTotalItems || 0),
  totalAmount: Number(data.prTotalAmount || 0),
  priority: String(data.prPriority || "MEDIUM").toUpperCase(),
  status: String(data.prStatus || "DRAFT").toUpperCase().replace(/\s+/g, "_"),
});

export default function usePurchasesOrder() {
  const { formatMoney } = useCurrency();
  const [search, setSearch] = useState("");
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

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  const [startDate, endDate] = dateRange;

  const loadOptions = async () => {
    try {
      const data = await getPurchaseOptions();
      setOptions({ suppliers: data.suppliers || [] });
    } catch (error) {
      console.error("Failed to load purchase order options", error);
    }
  };

  const loadOrders = async () => {
    try {
      setLoading(true);
      const data = await getPurchaseOrders({
        search,
        page: 1,
        limit: 500,
        ...(category !== "all" && { supplierId: category }),
        ...(status !== "all" && { status }),
        ...(priority !== "all" && { priority }),
        ...(startDate && { startDate: startDate.toISOString() }),
        ...(endDate && { endDate: endDate.toISOString() }),
      });

      setRows((data.rows || data.orders || []).map(mapOrderRow));
      setSummary(data.summary || {});
    } catch (error) {
      console.error("Failed to load purchase orders", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load purchase orders.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOptions();
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadOrders, 300);
    return () => clearTimeout(timer);
  }, [search, category, status, priority, startDate, endDate]);

  const filtered = rows;

  const totalOrders = Number(summary.totalOrders ?? filtered.length);
  const activeOrders = Number(summary.activeOrders ?? filtered.filter((r) => r.prStatus !== "Cancelled").length);
  const draftOrders = Number(summary.draftOrders ?? filtered.filter((r) => r.prStatus === "Draft").length);
  const pendingApproval = Number(summary.pendingApproval ?? filtered.filter((r) => r.prStatus === "Pending Approval").length);
  const approvedOrders = Number(summary.approvedOrders ?? filtered.filter((r) => r.prStatus === "Approved").length);
  const totalValue = Number(summary.totalValue ?? filtered.reduce((sum, r) => sum + Number(r.prTotalAmount || 0), 0));

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;
  const paginatedRows = useMemo(() => filtered.slice(startIndex, endIndex), [filtered, startIndex, endIndex]);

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

  const currentPageIds = paginatedRows.map((r) => r.prID);
  const allSelectedOnPage = currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.includes(id));
  const someSelectedOnPage = currentPageIds.some((id) => selectedIds.includes(id)) && !allSelectedOnPage;

  const handleToggleAllOnPage = (checked) => {
    if (checked) setSelectedIds((prev) => Array.from(new Set([...prev, ...currentPageIds])));
    else {
      const pageSet = new Set(currentPageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    }
  };

  const handleToggleRow = (id, checked) => {
    setSelectedIds((prev) => {
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((item) => item !== id);
    });
  };

  const handleEditSave = async (updated) => {
    try {
      if (!selectedProduct?.id) return;
      const result = await updatePurchaseOrder(selectedProduct.id, toApiPayload(updated));
      const mapped = mapOrderRow(result.row || result.order);
      setRows((prev) => prev.map((row) => (row.id === selectedProduct.id ? mapped : row)));
      appToast.info("Purchase order updated successfully");
      setEditOpen(false);
      await loadOrders();
    } catch (error) {
      console.error("Update purchase order failed", error);
      appToast.error(error?.response?.data?.message || "Failed to update purchase order.");
    }
  };

  const handleAddSave = async (data) => {
    try {
      const result = await createPurchaseOrder(toApiPayload(data));
      const mapped = mapOrderRow(result.row || result.order);
      setRows((prev) => [mapped, ...prev]);
      appToast.success("Purchase order created successfully");
      setAddOpen(false);
      await loadOrders();
    } catch (error) {
      console.error("Create purchase order failed", error);
      appToast.error(error?.response?.data?.message || "Failed to create purchase order.");
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    const ok = window.confirm(labelForConfirm ? `Are you sure you want to delete "${labelForConfirm}"?` : "Are you sure you want to delete this item?");
    if (!ok) return;

    try {
      setDeletingId(rowId);
      await deletePurchaseOrder(rowId);
      appToast.error("Purchase order deleted successfully");
      setRows((prev) => prev.filter((row) => row.id !== rowId));
      await loadOrders();
    } catch (error) {
      console.error("Delete purchase order failed", error);
      appToast.error(error?.response?.data?.message || "Failed to delete purchase order.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCurrentCsv = () => {
    const data = paginatedRows.map((item) => ({
      OrderID: item.prCode,
      Supplier: item.prSupplier,
      OrderDate: item.prOrderDate,
      ExpectedDelivery: item.prExpectedDelivery,
      TotalItems: item.prTotalItems,
      TotalAmount: formatMoney(item.prTotalAmount),
      Priority: item.prPriority,
      Status: item.prStatus,
      CreatedBy: item.prCreatedBy?.name || item.prCreatedBy?.fullName || "-",
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `purchase_order_page_${currentPage}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = () => {
    const doc = new jsPDF();
    autoTable(doc, {
      head: [["Order ID", "Supplier", "Order Date", "Expected Delivery", "Total Items", "Total Amount", "Priority", "Status", "Created By"]],
      body: paginatedRows.map((item) => [
        item.prCode,
        item.prSupplier,
        item.prOrderDate,
        item.prExpectedDelivery,
        item.prTotalItems,
        formatMoney(item.prTotalAmount),
        item.prPriority,
        item.prStatus,
        item.prCreatedBy?.name || item.prCreatedBy?.fullName || "-",
      ]),
      startY: 20,
    });
    doc.text(`Purchase Order Export - Page ${currentPage}`, 14, 15);
    doc.save(`purchase_order_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = () => {
    const data = paginatedRows.map((item) => ({
      OrderID: item.prCode,
      Supplier: item.prSupplier,
      OrderDate: item.prOrderDate,
      ExpectedDelivery: item.prExpectedDelivery,
      TotalItems: item.prTotalItems,
      TotalAmount: formatMoney(item.prTotalAmount),
      Priority: item.prPriority,
      Status: item.prStatus,
      CreatedBy: item.prCreatedBy?.name || item.prCreatedBy?.fullName || "-",
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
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