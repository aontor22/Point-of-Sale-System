import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  createPurchaseReturn,
  deletePurchaseReturn,
  getPurchaseOptions,
  getPurchaseReturns,
  updatePurchaseReturn,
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

const mapReturnRow = (item) => ({
  id: item.id,
  returnID: item.returnID || item.id,
  returnCode: item.returnCode || item.returnNo || "-",
  purchaseOrderCode: item.purchaseOrderCode || item.purchaseOrderNo || "-",
  supplierId: item.supplierId || "",
  supplier: item.supplier || item.supplier?.name || "-",
  productId: item.productId || "",
  returnDate: formatDate(item.returnDate),
  returnDateRaw: dateInputValue(item.returnDate),
  product: item.product || item.product?.name || "-",
  qtyReturned: Number(item.qtyReturned || item.quantity || 0),
  refundAmount: Number(item.refundAmount || 0),
  reason: item.reason || "-",
  status: toTitle(item.status || "PENDING"),
  raw: item.raw || item,
});

const toApiPayload = (data = {}) => ({
  returnNo: data.returnCode,
  purchaseOrderNo: data.purchaseOrderCode,
  supplierId: data.supplierId || data.supplier || null,
  productId: data.productId || data.product || null,
  returnDate: data.returnDateRaw || data.returnDate || null,
  quantity: Number(data.qtyReturned || 1),
  refundAmount: Number(data.refundAmount || 0),
  reason: data.reason || null,
  status: String(data.status || "PENDING").toUpperCase().replace(/\s+/g, "_"),
});

export default function usePurchasesReturn() {
  const { formatMoney } = useCurrency();
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [reasons, setReason] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [dateRange, setDateRange] = useState([null, null]);
  const [deletingId, setDeletingId] = useState(null);
  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState({ suppliers: [], products: [], purchaseOrders: [] });
  const [summary, setSummary] = useState({
    totalReturns: 0,
    totalItemsReturned: 0,
    pendingReturns: 0,
    completedReturns: 0,
    totalRefund: 0,
  });
  const [isInventoryReportVisible, setInventoryReportVisible] = useState(true);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  const [startDate, endDate] = dateRange;

  const loadOptions = async () => {
    try {
      const data = await getPurchaseOptions();
      setOptions({
        suppliers: data.suppliers || [],
        products: data.products || [],
        purchaseOrders: data.purchaseOrders || [],
      });
    } catch (error) {
      console.error("Failed to load purchase return options", error);
    }
  };

  const loadReturns = async () => {
    try {
      setLoading(true);
      const data = await getPurchaseReturns({
        search,
        page: 1,
        limit: 500,
        ...(category !== "all" && { supplierId: category }),
        ...(status !== "all" && { status }),
        ...(reasons !== "all" && { reason: reasons }),
        ...(startDate && { startDate: startDate.toISOString() }),
        ...(endDate && { endDate: endDate.toISOString() }),
      });

      setRows((data.rows || data.returns || []).map(mapReturnRow));
      setSummary(data.summary || {});
    } catch (error) {
      console.error("Failed to load purchase returns", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load purchase returns.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOptions();
  }, []);

  useEffect(() => {
    const timer = setTimeout(loadReturns, 300);
    return () => clearTimeout(timer);
  }, [search, category, reasons, status, startDate, endDate]);

  const filtered = rows;
  const totalReturns = Number(summary.totalReturns ?? filtered.length);
  const totalItemsReturned = Number(summary.totalItemsReturned ?? filtered.reduce((sum, r) => sum + Number(r.qtyReturned || 0), 0));
  const pendingReturns = Number(summary.pendingReturns ?? filtered.filter((r) => r.status === "Pending").length);
  const completedReturns = Number(summary.completedReturns ?? filtered.filter((r) => r.status === "Completed").length);
  const totalRefund = Number(summary.totalRefund ?? filtered.reduce((sum, r) => sum + Number(r.refundAmount || 0), 0));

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

  const currentPageIds = paginatedRows.map((r) => r.returnID);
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
      if (!selectedReturn?.id) return;
      const result = await updatePurchaseReturn(selectedReturn.id, toApiPayload(updated));
      const mapped = mapReturnRow(result.row || result.return);
      setRows((prev) => prev.map((row) => (row.id === selectedReturn.id ? mapped : row)));
      appToast.info("Purchase return updated successfully");
      setEditOpen(false);
      await loadReturns();
    } catch (error) {
      console.error("Update purchase return failed", error);
      appToast.error(error?.response?.data?.message || "Failed to update purchase return.");
    }
  };

  const handleAddSave = async (data) => {
    try {
      const result = await createPurchaseReturn(toApiPayload(data));
      const mapped = mapReturnRow(result.row || result.return);
      setRows((prev) => [mapped, ...prev]);
      appToast.success("Purchase return created successfully");
      setAddOpen(false);
      await loadReturns();
    } catch (error) {
      console.error("Create purchase return failed", error);
      appToast.error(error?.response?.data?.message || "Failed to create purchase return.");
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    const ok = window.confirm(labelForConfirm ? `Are you sure you want to delete "${labelForConfirm}"?` : "Are you sure you want to delete this item?");
    if (!ok) return;

    try {
      setDeletingId(rowId);
      await deletePurchaseReturn(rowId);
      appToast.error("Purchase return deleted successfully");
      setRows((prev) => prev.filter((row) => row.id !== rowId));
      await loadReturns();
    } catch (error) {
      console.error("Delete purchase return failed", error);
      appToast.error(error?.response?.data?.message || "Failed to delete purchase return.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleExportCurrentCsv = () => {
    const data = paginatedRows.map((item) => ({
      ReturnID: item.returnCode,
      PurchaseOrder: item.purchaseOrderCode,
      Supplier: item.supplier,
      ReturnDate: item.returnDate,
      Product: item.product,
      QtyReturned: item.qtyReturned,
      RefundAmount: formatMoney(item.refundAmount),
      Reason: item.reason,
      Status: item.status,
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `purchase_return_page_${currentPage}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = () => {
    const doc = new jsPDF();
    autoTable(doc, {
      head: [["Return ID", "Purchase Order", "Supplier", "Return Date", "Product", "Qty Returned", "Refund Amount", "Reason", "Status"]],
      body: paginatedRows.map((item) => [
        item.returnCode,
        item.purchaseOrderCode,
        item.supplier,
        item.returnDate,
        item.product,
        item.qtyReturned,
        formatMoney(item.refundAmount),
        item.reason,
        item.status,
      ]),
      startY: 20,
    });
    doc.text(`Purchase Return Export - Page ${currentPage}`, 14, 15);
    doc.save(`purchase_return_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = () => {
    const data = paginatedRows.map((item) => ({
      ReturnID: item.returnCode,
      PurchaseOrder: item.purchaseOrderCode,
      Supplier: item.supplier,
      ReturnDate: item.returnDate,
      Product: item.product,
      QtyReturned: item.qtyReturned,
      RefundAmount: formatMoney(item.refundAmount),
      Reason: item.reason,
      Status: item.status,
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Purchase_Return_Page");
    XLSX.writeFile(workbook, `purchase_return_page_${currentPage}.xlsx`);
  };

  return {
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
    rows,
    options,
    filtered,
    totalReturns,
    totalItemsReturned,
    pendingReturns,
    completedReturns,
    totalRefund,
    isInventoryReportVisible,
    setInventoryReportVisible,
    rowsPerPage,
    setRowsPerPage,
    currentPage,
    totalPages,
    pageItems,
    paginatedRows,
    selectedIds,
    allSelectedOnPage,
    someSelectedOnPage,
    handleToggleAllOnPage,
    handleToggleRow,
    handleEditSave,
    handleAddSave,
    handleDelete,
    handleExportCurrentCsv,
    handleExportCurrentPdf,
    handleExportCurrentXls,
    setPage,
  };
}