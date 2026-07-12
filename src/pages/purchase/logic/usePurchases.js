import { useEffect, useMemo, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  getPurchases,
  getPurchaseOptions,
  createPurchase,
  updatePurchase,
  deletePurchase,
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

const normalizeStatus = (value = "") => {
  return String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const formatInputDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const toEnumValue = (value = "") =>
  String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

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
  const { formatMoney } = useCurrency();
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
  const [options, setOptions] = useState({
    suppliers: [],
    products: [],
    stores: [],
    warehouses: [],
  });
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [deletingId, setDeletingId] = useState(null);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [startDate, endDate] = dateRange;

  const supplierOptions = [
    { label: "No Supplier", value: "none" },
    ...options.suppliers.map((item) => ({ label: item.name, value: item.id })),
  ];

  const productOptions = [
    { label: "No Product", value: "none" },
    ...options.products.map((item) => ({
      label: `${item.name}${item.sku ? ` (${item.sku})` : ""}`,
      value: item.id,
    })),
  ];

  const storeOptions = [
    { label: "No Store", value: "none" },
    ...(options.stores || []).map((item) => ({ label: item.name, value: item.id })),
  ];

  const warehouseOptions = [
    { label: "No Warehouse", value: "none" },
    ...(options.warehouses || []).map((item) => ({ label: item.name, value: item.id })),
  ];

  const paymentStatusOptions = [
    { label: "Paid", value: "PAID" },
    { label: "Pending", value: "PENDING" },
    { label: "Partial", value: "PARTIAL" },
    { label: "Overdue", value: "OVERDUE" },
  ];

  const paymentMethodOptions = [
    { label: "Cash", value: "CASH" },
    { label: "Card", value: "CARD" },
    { label: "Bank", value: "BANK" },
    { label: "bKash", value: "BKASH" },
    { label: "Nagad", value: "NAGAD" },
    { label: "Rocket", value: "ROCKET" },
    { label: "PayPal", value: "PAYPAL" },
    { label: "Stripe", value: "STRIPE" },
  ];

  const deliveryStatusOptions = [
    { label: "Delivered", value: "DELIVERED" },
    { label: "Processing", value: "PROCESSING" },
    { label: "In Transit", value: "IN_TRANSIT" },
    { label: "Delayed", value: "DELAYED" },
  ];

  const viewFields = [
    { key: "poCode", label: "Purchase ID" },
    { key: "poSupplier", label: "Supplier" },
    { key: "poDate", label: "Date" },
    { key: "poProduct", label: "Product" },
    { key: "poQuantity", label: "Quantity" },
    { key: "poUnitPrice", label: "Unit Price", render: (value) => formatMoney(value) },
    { key: "poTotalAmount", label: "Total Amount", render: (value) => formatMoney(value) },
    { key: "poPaymentStatus", label: "Payment" },
    { key: "poDeliveryStatus", label: "Delivery" },
  ];

  const addFormFields = [
    { name: "referenceNo", label: "Purchase ID", type: "text", placeholder: "Auto generated if empty" },
    { name: "supplierId", label: "Supplier", type: "select", required: true, options: supplierOptions },
    { name: "productId", label: "Product", type: "select", required: true, options: productOptions },
    { name: "batchNo", label: "Batch No", type: "text", placeholder: "Auto generated if empty" },
    { name: "manufacturedDate", label: "MFG Date", type: "date" },
    { name: "expiryDate", label: "Expiry Date", type: "date" },
    { name: "quantity", label: "Quantity", type: "number", required: true },
    { name: "costPrice", label: "Unit Price", type: "number", required: true },
    { name: "paymentStatus", label: "Payment Status", type: "select", required: true, options: paymentStatusOptions },
    { name: "paymentMethod", label: "Payment Method", type: "select", required: true, options: paymentMethodOptions },
    { name: "deliveryStatus", label: "Delivery Status", type: "select", required: true, options: deliveryStatusOptions },
    { name: "storeId", label: "Store", type: "select", options: storeOptions },
    { name: "warehouseId", label: "Warehouse", type: "select", options: warehouseOptions },
    { name: "dueDate", label: "Due Date", type: "date" },
  ];

  const editFormFields = [
    { name: "referenceNo", label: "Purchase ID", type: "text", required: true },
    { name: "supplierId", label: "Supplier", type: "select", required: true, options: supplierOptions },
    { name: "paymentStatus", label: "Payment Status", type: "select", required: true, options: paymentStatusOptions },
    { name: "paymentMethod", label: "Payment Method", type: "select", required: true, options: paymentMethodOptions },
    { name: "deliveryStatus", label: "Delivery Status", type: "select", required: true, options: deliveryStatusOptions },
    { name: "storeId", label: "Store", type: "select", options: storeOptions },
    { name: "warehouseId", label: "Warehouse", type: "select", options: warehouseOptions },
    { name: "dueDate", label: "Due Date", type: "date" },
  ];

  const loadOptions = async () => {
    try {
      const data = await getPurchaseOptions();
      setOptions({
        suppliers: data.suppliers || [],
        products: data.products || [],
        stores: data.stores || [],
        warehouses: data.warehouses || [],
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
      appToast.error(error?.response?.data?.message || "Failed to load purchases.");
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


  const getEditInitialData = (row) => ({
    ...row,
    referenceNo: row.poCode || "",
    supplierId: row.poSupplierId || "none",
    storeId: row.raw?.storeId || "none",
    warehouseId: row.raw?.warehouseId || "none",
    paymentStatus: row.raw?.payments?.[0]?.status || toEnumValue(row.poPaymentStatus) || "PENDING",
    paymentMethod:
      row.raw?.paymentMethod || row.raw?.payments?.[0]?.paymentMethod || "CASH",
    deliveryStatus: row.raw?.status || toEnumValue(row.poDeliveryStatus) || "PENDING",
    dueDate: formatInputDate(row.raw?.dueDate),
  });

  const handleView = (row) => {
    setSelectedItem(row);
    setViewOpen(true);
  };

  const handleEdit = (row) => {
    setSelectedItem(getEditInitialData(row));
    setEditOpen(true);
  };

  const cleanPayload = (payload) => ({
    ...payload,
    supplierId: payload.supplierId === "none" ? null : payload.supplierId,
    productId: payload.productId === "none" ? null : payload.productId,
    storeId: payload.storeId === "none" ? null : payload.storeId,
    warehouseId: payload.warehouseId === "none" ? null : payload.warehouseId,
    quantity: payload.quantity ? Number(payload.quantity) : undefined,
    costPrice: payload.costPrice ? Number(payload.costPrice) : undefined,
  });

  const handleAddSave = async (formData) => {
    try {
      await createPurchase(cleanPayload(formData));
      appToast.success("Purchase created successfully");
      setAddOpen(false);
      await loadPurchases();
    } catch (error) {
      console.error("Create purchase failed:", error);
      appToast.error(error?.response?.data?.message || "Failed to create purchase.");
    }
  };

  const handleEditSave = async (formData) => {
    try {
      if (!selectedItem?.poID) return;

      await updatePurchase(selectedItem.poID, cleanPayload(formData));
      appToast.info("Purchase updated successfully");
      setEditOpen(false);
      await loadPurchases();
    } catch (error) {
      console.error("Update purchase failed:", error);
      appToast.error(error?.response?.data?.message || "Failed to update purchase.");
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    const ok = window.confirm(labelForConfirm ? `Are you sure you want to delete "${labelForConfirm}"?` : "Are you sure you want to delete this item?");
    if (!ok) return;

    try {
      setDeletingId(rowId);
      await deletePurchase(rowId);
      appToast.error("Purchase deleted successfully");
      setRows((prev) => prev.filter((row) => row.poID !== rowId));
      await loadPurchases();
    } catch (error) {
      console.error("Delete failed:", error);
      appToast.error(error?.response?.data?.message || "Failed to delete purchase.");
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
      UnitPrice: formatMoney(item.poUnitPrice),
      TotalAmount: formatMoney(item.poTotalAmount),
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
      formatMoney(item.poUnitPrice),
      formatMoney(item.poTotalAmount),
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
      UnitPrice: formatMoney(item.poUnitPrice),
      TotalAmount: formatMoney(item.poTotalAmount),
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

    selectedItem,
    setSelectedItem,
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
  };
}