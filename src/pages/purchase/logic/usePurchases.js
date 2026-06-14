import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  getPurchases,
  getPurchaseOptions,
  deletePurchase,
} from "@/services/purchaseService";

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

const normalizeStatus = (value = "") => {
  return String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const mapPurchaseRow = (item) => ({
  id: item.id,
  poID: item.poID || item.id,
  poCode: item.poCode || item.referenceNo || "-",
  poSupplierId: item.poSupplierId || item.supplierId || "",
  poSupplier: item.poSupplier || item.supplier?.name || "-",
  poDate: formatDate(item.poDate || item.createdAt),
  poProductId: item.poProductId || item.items?.[0]?.productId || "",
  poProduct: item.poProduct || item.items?.[0]?.product?.name || "-",
  poQuantity: Number(item.poQuantity || item.items?.[0]?.quantity || item.totalItems || 0),
  poUnitPrice: Number(item.poUnitPrice || item.items?.[0]?.costPrice || 0),
  poTotalAmount: Number(item.poTotalAmount || item.totalAmount || 0),
  poPaymentStatus: normalizeStatus(item.poPaymentStatus || item.payments?.[0]?.status || (Number(item.dueAmount || 0) <= 0 ? "PAID" : "PENDING")),
  poDeliveryStatus: item.poDeliveryStatus || normalizeStatus(item.status || "PENDING"),
  raw: item.raw || item,
});

export default function usePurchases() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [dateRange, setDateRange] = useState([null, null]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalPurchasesAmount: 0,
    paidAmount: 0,
    pendingPaymentAmount: 0,
    paidOrders: 0,
    pendingOrders: 0,
  });
  const [options, setOptions] = useState({ suppliers: [], products: [] });
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deletingId, setDeletingId] = useState(null);

  const [startDate, endDate] = dateRange;

  const loadOptions = async () => {
    try {
      const data = await getPurchaseOptions();
      setOptions({
        suppliers: data.suppliers || [],
        products: data.products || [],
      });
    } catch (error) {
      console.error("Failed to load purchase options", error);
    }
  };

  const loadPurchases = async () => {
    try {
      setLoading(true);
      const data = await getPurchases({
        search,
        page: 1,
        limit: 500,
        ...(category !== "all" && { supplierId: category }),
        ...(status !== "all" && { paymentStatus: status.toUpperCase() }),
        ...(startDate && { startDate: startDate.toISOString() }),
        ...(endDate && { endDate: endDate.toISOString() }),
      });

      setRows((data.rows || data.purchases || []).map(mapPurchaseRow));
      setSummary(data.summary || {});
    } catch (error) {
      console.error("Failed to load purchases", error);
      setRows([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOptions();
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadPurchases();
    }, 300);

    return () => clearTimeout(timer);
  }, [search, category, status, startDate, endDate]);

  const filtered = rows;

  const totalPurchasesAmount = Number(
    summary.totalPurchasesAmount ??
      filtered.reduce((sum, item) => sum + Number(item.poTotalAmount || 0), 0)
  );
  const paidAmount = Number(
    summary.paidAmount ??
      filtered.reduce(
        (sum, item) =>
          item.poPaymentStatus === "Paid" ? sum + Number(item.poTotalAmount || 0) : sum,
        0
      )
  );
  const pendingPaymentAmount = Number(
    summary.pendingPaymentAmount ?? Math.max(totalPurchasesAmount - paidAmount, 0)
  );
  const paidOrders = Number(
    summary.paidOrders ?? filtered.filter((item) => item.poPaymentStatus === "Paid").length
  );
  const pendingOrders = Number(
    summary.pendingOrders ?? filtered.filter((item) => item.poPaymentStatus !== "Paid").length
  );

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

  const currentPageIds = paginatedRows.map((r) => r.poID);
  const allSelectedOnPage = currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.includes(id));
  const someSelectedOnPage = currentPageIds.some((id) => selectedIds.includes(id)) && !allSelectedOnPage;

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
      if (checked) return prev.includes(id) ? prev : [...prev, id];
      return prev.filter((item) => item !== id);
    });
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    const ok = window.confirm(labelForConfirm ? `Are you sure you want to delete "${labelForConfirm}"?` : "Are you sure you want to delete this item?");
    if (!ok) return;

    try {
      setDeletingId(rowId);
      await deletePurchase(rowId);
      setRows((prev) => prev.filter((row) => row.poID !== rowId));
      await loadPurchases();
    } catch (error) {
      console.error("Delete failed:", error);
      alert(error?.response?.data?.message || "Failed to delete purchase.");
    } finally {
      setDeletingId(null);
    }
  };

  const exportRows = paginatedRows;

  const handleExportCurrentCsv = () => {
    const data = exportRows.map((item) => ({
      PurchaseID: item.poCode,
      Supplier: item.poSupplier,
      Date: item.poDate,
      Product: item.poProduct,
      Quantity: item.poQuantity,
      UnitPrice: item.poUnitPrice,
      TotalAmount: item.poTotalAmount,
      Payment: item.poPaymentStatus,
      Delivery: item.poDeliveryStatus,
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `purchase_page_${currentPage}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = () => {
    const doc = new jsPDF();
    const tableRows = exportRows.map((item) => [
      item.poCode,
      item.poSupplier,
      item.poDate,
      item.poProduct,
      item.poQuantity,
      `$${item.poUnitPrice}`,
      `$${item.poTotalAmount}`,
      item.poPaymentStatus,
      item.poDeliveryStatus,
    ]);

    autoTable(doc, {
      head: [["Purchase ID", "Supplier", "Date", "Product", "Quantity", "Unit Price", "Total Amount", "Payment", "Delivery"]],
      body: tableRows,
      startY: 20,
    });
    doc.text(`Purchase Export - Page ${currentPage}`, 14, 15);
    doc.save(`purchase_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = () => {
    const data = exportRows.map((item) => ({
      PurchaseID: item.poCode,
      Supplier: item.poSupplier,
      Date: item.poDate,
      Product: item.poProduct,
      Quantity: item.poQuantity,
      UnitPrice: item.poUnitPrice,
      TotalAmount: item.poTotalAmount,
      Payment: item.poPaymentStatus,
      Delivery: item.poDeliveryStatus,
    }));
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Purchase_Page");
    XLSX.writeFile(workbook, `purchase_page_${currentPage}.xlsx`);
  };

  return {
    search,
    setSearch,
    category,
    setCategory,
    status,
    setStatus,
    loading,
    dateRange,
    setDateRange,
    rows,
    filtered,
    options,
    totalPurchasesAmount,
    paidAmount,
    pendingPaymentAmount,
    paidOrders,
    pendingOrders,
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
    deletingId,
    handleToggleAllOnPage,
    handleToggleRow,
    handleDelete,
    handleExportCurrentCsv,
    handleExportCurrentPdf,
    handleExportCurrentXls,
  };
}
