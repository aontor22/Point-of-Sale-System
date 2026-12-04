import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  getPurchases,
  getPurchaseOptions,
  createPurchase,
  updatePurchase,
  deletePurchase,
} from "@/services/purchaseService";
import { can } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const formatInputDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const toApiDate = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
};

const normalizeStatus = (value = "") =>
  String(value || "")
    .trim()
    .toLowerCase()
    .split("_")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const toEnumValue = (value = "") =>
  String(value || "")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");

const mapPurchaseRow = (item = {}) => {
  const raw = item.raw || item;
  const firstItem = raw.items?.[0] || {};
  const firstPayment = raw.payments?.[0] || {};

  return {
    ...item,
    id: item.id || item.poID,
    poID: item.poID || item.id,
    poCode: item.poCode || raw.referenceNo || "-",
    poSupplierId: item.poSupplierId || raw.supplierId || "",
    poSupplier: item.poSupplier || raw.supplier?.name || "-",
    poDateValue: item.poDate || raw.createdAt || null,
    poDate: formatDate(item.poDate || raw.createdAt),
    poProductId: item.poProductId || firstItem.productId || "",
    poProduct: item.poProduct || firstItem.product?.name || "-",
    poQuantity: Number(item.poQuantity ?? firstItem.quantity ?? raw.totalItems ?? 0),
    poUnitPrice: Number(item.poUnitPrice ?? firstItem.costPrice ?? 0),
    poTotalAmount: Number(item.poTotalAmount ?? raw.totalAmount ?? 0),
    poPaymentStatus: normalizeStatus(
      item.poPaymentStatus ||
        firstPayment.status ||
        (Number(raw.dueAmount || 0) <= 0
          ? "PAID"
          : Number(raw.paidAmount || 0) > 0
            ? "PARTIAL"
            : "PENDING")
    ),
    poDeliveryStatus:
      item.poDeliveryStatus ||
      ({
        RECEIVED: "Delivered",
        PENDING: "Processing",
        ORDERED: "In Transit",
        CANCELLED: "Delayed",
      }[String(raw.status || "").toUpperCase()] || normalizeStatus(raw.status || "PENDING")),
    raw,
  };
};

const buildPageList = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push("ellipsis-start");
  for (let value = start; value <= end; value += 1) pages.push(value);
  if (end < totalPages - 1) pages.push("ellipsis-end");

  pages.push(totalPages);
  return pages;
};


const PAYMENT_STATUS_OPTIONS = [
  { label: "Paid", value: "PAID" },
  { label: "Pending", value: "PENDING" },
  { label: "Partial", value: "PARTIAL" },
  { label: "Overdue", value: "OVERDUE" },
];

const PAYMENT_METHOD_OPTIONS = [
  { label: "Cash", value: "CASH" },
  { label: "Card", value: "CARD" },
  { label: "Bank", value: "BANK" },
  { label: "bKash", value: "BKASH" },
  { label: "Nagad", value: "NAGAD" },
  { label: "Rocket", value: "ROCKET" },
  { label: "PayPal", value: "PAYPAL" },
  { label: "Stripe", value: "STRIPE" },
];

const DELIVERY_STATUS_OPTIONS = [
  { label: "Delivered", value: "DELIVERED" },
  { label: "Processing", value: "PROCESSING" },
  { label: "In Transit", value: "IN_TRANSIT" },
  { label: "Delayed", value: "DELAYED" },
];

const isReturnLifecycleLocked = (formData = {}) =>
  ["PARTIALLY_RETURNED", "RETURNED"].includes(formData.deliveryStatus);

const getInventoryLockedStatusOptions = (formData = {}) => {
  if (!isReturnLifecycleLocked(formData)) return DELIVERY_STATUS_OPTIONS;

  return [
    {
      label:
        formData.deliveryStatus === "RETURNED"
          ? "Returned"
          : "Partially Returned",
      value: formData.deliveryStatus,
    },
  ];
};

export default function usePurchases() {
  const { formatMoney } = useCurrency();
  const requestSequence = useRef(0);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dateRange, setDateRange] = useState([null, null]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalPurchasesAmount: 0,
    paidAmount: 0,
    pendingPaymentAmount: 0,
    paidOrders: 0,
    pendingOrders: 0,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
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
        setOptionsLoading(true);
        const data = await getPurchaseOptions();
        if (!active) return;

        setOptions({
          suppliers: Array.isArray(data?.suppliers) ? data.suppliers : [],
          products: Array.isArray(data?.products) ? data.products : [],
          stores: Array.isArray(data?.stores) ? data.stores : [],
          warehouses: Array.isArray(data?.warehouses) ? data.warehouses : [],
        });
      } catch (error) {
        console.error("Failed to load purchase options", error);
        if (active) {
          appToast.error(
            error?.response?.data?.message || "Failed to load purchase options"
          );
        }
      } finally {
        if (active) setOptionsLoading(false);
      }
    };

    loadOptions();

    return () => {
      active = false;
    };
  }, []);

  const loadPurchases = useCallback(async () => {
    const requestId = ++requestSequence.current;

    try {
      setLoading(true);
      const data = await getPurchases({
        page,
        limit: rowsPerPage,
        search: debouncedSearch || undefined,
        supplierId: category !== "all" ? category : undefined,
        paymentStatus: status !== "all" ? toEnumValue(status) : undefined,
        startDate: toApiDate(startDate),
        endDate: toApiDate(endDate),
      });

      if (requestId !== requestSequence.current) return;

      const nextRows = Array.isArray(data?.rows)
        ? data.rows.map(mapPurchaseRow)
        : Array.isArray(data?.purchases)
          ? data.purchases.map(mapPurchaseRow)
          : [];

      setRows(nextRows);
      setSummary({
        totalPurchasesAmount: Number(data?.summary?.totalPurchasesAmount || 0),
        paidAmount: Number(data?.summary?.paidAmount || 0),
        pendingPaymentAmount: Number(data?.summary?.pendingPaymentAmount || 0),
        paidOrders: Number(data?.summary?.paidOrders || 0),
        pendingOrders: Number(data?.summary?.pendingOrders || 0),
      });

      const nextPagination = {
        total: Number(data?.pagination?.total || 0),
        page: Math.max(1, Number(data?.pagination?.page || page)),
        limit: Math.max(1, Number(data?.pagination?.limit || rowsPerPage)),
        totalPages: Math.max(1, Number(data?.pagination?.totalPages || 1)),
      };
      setPagination(nextPagination);

      if (page > nextPagination.totalPages) {
        setPage(nextPagination.totalPages);
      }

      setSelectedIds((previous) =>
        previous.filter((id) => nextRows.some((row) => row.poID === id))
      );
    } catch (error) {
      if (requestId !== requestSequence.current) return;
      console.error("Failed to load purchases", error);
      setRows([]);
      setPagination((previous) => ({ ...previous, total: 0, totalPages: 1 }));
      appToast.error(
        error?.response?.data?.message || "Failed to load purchases"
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
    rowsPerPage,
    startDate,
    status,
  ]);

  useEffect(() => {
    loadPurchases();
  }, [loadPurchases]);

  const supplierOptions = useMemo(
    () =>
      options.suppliers.map((item) => ({
        label: item.name,
        value: item.id,
      })),
    [options.suppliers]
  );

  const productOptions = useMemo(
    () =>
      options.products.map((item) => ({
        label: `${item.name}${item.sku ? ` (${item.sku})` : ""}`,
        value: item.id,
      })),
    [options.products]
  );

  const storeOptions = useMemo(
    () => [
      { label: "No Store", value: "none" },
      ...options.stores.map((item) => ({ label: item.name, value: item.id })),
    ],
    [options.stores]
  );

  const warehouseOptions = useMemo(
    () => [
      { label: "No Warehouse", value: "none" },
      ...options.warehouses.map((item) => ({
        label: item.name,
        value: item.id,
      })),
    ],
    [options.warehouses]
  );

  const viewFields = useMemo(
    () => [
      { key: "poCode", label: "Purchase ID" },
      { key: "poSupplier", label: "Supplier" },
      { key: "poDate", label: "Date" },
      { key: "poProduct", label: "Product" },
      { key: "poQuantity", label: "Quantity" },
      {
        key: "poUnitPrice",
        label: "Unit Price",
        render: (value) => formatMoney(value),
      },
      {
        key: "poOriginalTotalAmount",
        label: "Original Total",
        render: (value) => formatMoney(value),
      },
      {
        key: "poReturnCreditTotal",
        label: "Supplier Return Credit",
        render: (value) => formatMoney(value),
      },
      {
        key: "poTotalAmount",
        label: "Net Total Amount",
        render: (value) => formatMoney(value),
      },
      { key: "poPaymentStatus", label: "Payment" },
      { key: "poDeliveryStatus", label: "Delivery" },
    ],
    [formatMoney]
  );

  const addFormFields = useMemo(
    () => [
      {
        name: "referenceNo",
        label: "Purchase ID",
        type: "text",
        placeholder: "Auto generated if empty",
      },
      {
        name: "supplierId",
        label: "Supplier",
        type: "select",
        required: true,
        options: supplierOptions,
      },
      {
        name: "productId",
        label: "Product",
        type: "select",
        required: true,
        options: productOptions,
      },
      {
        name: "batchNo",
        label: "Batch No",
        type: "text",
        placeholder: "Auto generated if empty",
      },
      { name: "manufacturedDate", label: "MFG Date", type: "date" },
      { name: "expiryDate", label: "Expiry Date", type: "date" },
      {
        name: "quantity",
        label: "Quantity",
        type: "number",
        required: true,
      },
      {
        name: "costPrice",
        label: "Unit Price",
        type: "number",
        required: true,
      },
      {
        name: "paymentStatus",
        label: "Payment Status",
        type: "select",
        required: true,
        options: PAYMENT_STATUS_OPTIONS,
      },
      {
        name: "paymentMethod",
        label: "Payment Method",
        type: "select",
        required: true,
        options: PAYMENT_METHOD_OPTIONS,
      },
      {
        name: "deliveryStatus",
        label: "Delivery Status",
        type: "select",
        required: true,
        options: DELIVERY_STATUS_OPTIONS,
      },
      {
        name: "storeId",
        label: "Store",
        type: "select",
        options: storeOptions,
      },
      {
        name: "warehouseId",
        label: "Warehouse",
        type: "select",
        options: warehouseOptions,
      },
      { name: "dueDate", label: "Due Date", type: "date" },
    ],
    [productOptions, storeOptions, supplierOptions, warehouseOptions]
  );

  const editFormFields = useMemo(
    () => [
      {
        name: "referenceNo",
        label: "Purchase ID",
        type: "text",
        required: true,
        disabled: isReturnLifecycleLocked,
      },
      {
        name: "supplierId",
        label: "Supplier",
        type: "select",
        required: true,
        disabled: isReturnLifecycleLocked,
        options: supplierOptions,
      },
      {
        name: "paymentStatus",
        label: "Payment Status",
        type: "select",
        required: true,
        options: PAYMENT_STATUS_OPTIONS,
      },
      {
        name: "paymentMethod",
        label: "Payment Method",
        type: "select",
        required: true,
        options: PAYMENT_METHOD_OPTIONS,
      },
      {
        name: "deliveryStatus",
        label: "Delivery Status",
        type: "select",
        required: true,
        disabled: isReturnLifecycleLocked,
        options: getInventoryLockedStatusOptions,
      },
      {
        name: "storeId",
        label: "Store",
        type: "select",
        disabled: isReturnLifecycleLocked,
        options: storeOptions,
      },
      {
        name: "warehouseId",
        label: "Warehouse",
        type: "select",
        disabled: isReturnLifecycleLocked,
        options: warehouseOptions,
      },
      { name: "dueDate", label: "Due Date", type: "date" },
    ],
    [storeOptions, supplierOptions, warehouseOptions]
  );

  const totalPurchasesAmount = Number(summary.totalPurchasesAmount || 0);
  const paidAmount = Number(summary.paidAmount || 0);
  const pendingPaymentAmount = Number(summary.pendingPaymentAmount || 0);
  const paidOrders = Number(summary.paidOrders || 0);
  const pendingOrders = Number(summary.pendingOrders || 0);

  const filtered = rows;
  const paginatedRows = rows;
  const totalPages = Math.max(1, pagination.totalPages);
  const currentPage = Math.min(page, totalPages);
  const pageItems = useMemo(
    () => buildPageList(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const currentPageIds = paginatedRows.map((row) => row.poID);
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

  const getEditInitialData = (row) => ({
    ...row,
    referenceNo: row.poCode || "",
    supplierId: row.poSupplierId || "",
    storeId: row.raw?.storeId || "none",
    warehouseId: row.raw?.warehouseId || "none",
    paymentStatus:
      row.raw?.payments?.[0]?.status ||
      toEnumValue(row.poPaymentStatus) ||
      "PENDING",
    paymentMethod:
      row.raw?.paymentMethod ||
      row.raw?.payments?.[0]?.paymentMethod ||
      "CASH",
    deliveryStatus:
      row.raw?.status || toEnumValue(row.poDeliveryStatus) || "PENDING",
    dueDate: formatInputDate(row.raw?.dueDate),
  });

  const handleView = (row) => {
    setSelectedItem(row);
    setViewOpen(true);
  };

  const handleEdit = (row) => {
    if (!can("purchases.update")) return;
    setSelectedItem(getEditInitialData(row));
    setEditOpen(true);
  };

  const cleanPayload = (payload = {}) => ({
    ...payload,
    referenceNo: String(payload.referenceNo || "").trim() || undefined,
    supplierId:
      payload.supplierId && payload.supplierId !== "none"
        ? payload.supplierId
        : null,
    productId:
      payload.productId && payload.productId !== "none"
        ? payload.productId
        : null,
    storeId:
      payload.storeId && payload.storeId !== "none" ? payload.storeId : null,
    warehouseId:
      payload.warehouseId && payload.warehouseId !== "none"
        ? payload.warehouseId
        : null,
    quantity:
      payload.quantity === undefined || payload.quantity === ""
        ? undefined
        : Number(payload.quantity),
    costPrice:
      payload.costPrice === undefined || payload.costPrice === ""
        ? undefined
        : Number(payload.costPrice),
    totalAmount:
      payload.totalAmount === undefined || payload.totalAmount === ""
        ? undefined
        : Number(payload.totalAmount),
  });

  const validateCreatePayload = (payload) => {
    if (!payload.supplierId || payload.supplierId === "none") {
      appToast.error("Supplier is required");
      return false;
    }

    if (!payload.productId || payload.productId === "none") {
      appToast.error("Product is required");
      return false;
    }

    const quantity = Number(payload.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      appToast.error("Quantity must be a positive whole number");
      return false;
    }

    const costPrice = Number(payload.costPrice);
    if (!Number.isFinite(costPrice) || costPrice < 0) {
      appToast.error("Unit price cannot be negative");
      return false;
    }

    if (
      payload.manufacturedDate &&
      payload.expiryDate &&
      new Date(payload.expiryDate) < new Date(payload.manufacturedDate)
    ) {
      appToast.error("Expiry date cannot be before manufactured date");
      return false;
    }

    return true;
  };

  const handleAddSave = async (formData) => {
    if (!can("purchases.create")) { appToast.error("Permission denied"); return; }
    if (saving || !validateCreatePayload(formData)) return;

    try {
      setSaving(true);
      await createPurchase(cleanPayload(formData));
      setAddOpen(false);

      if (page === 1) {
        await loadPurchases();
      } else {
        setPage(1);
      }

      appToast.success("Purchase created successfully");
    } catch (error) {
      console.error("Create purchase failed", error);
      appToast.error(
        error?.response?.data?.message || "Failed to create purchase"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (formData) => {
    if (!can("purchases.update")) { appToast.error("Permission denied"); return; }
    if (saving || !selectedItem?.poID) return;

    try {
      setSaving(true);
      await updatePurchase(selectedItem.poID, cleanPayload(formData));
      setEditOpen(false);
      setSelectedItem(null);
      await loadPurchases();
      appToast.success("Purchase updated successfully");
    } catch (error) {
      console.error("Update purchase failed", error);
      appToast.error(
        error?.response?.data?.message || "Failed to update purchase"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    if (!can("purchases.delete")) { appToast.error("Permission denied"); return; }
    const confirmed = window.confirm(
      labelForConfirm
        ? `Are you sure you want to delete "${labelForConfirm}"?`
        : "Are you sure you want to delete this purchase?"
    );
    if (!confirmed) return;
    if (!can("purchases.delete")) return;

    try {
      setDeletingId(rowId);
      await deletePurchase(rowId);

      if (rows.length === 1 && page > 1) {
        setPage((previous) => Math.max(1, previous - 1));
      } else {
        await loadPurchases();
      }

      appToast.success("Purchase deleted successfully");
    } catch (error) {
      console.error("Delete purchase failed", error);
      appToast.error(
        error?.response?.data?.message || "Failed to delete purchase"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const exportRows = paginatedRows;

  const getExportData = () =>
    exportRows.map((item) => ({
      "Purchase ID": item.poCode,
      Supplier: item.poSupplier,
      Date: item.poDate,
      Product: item.poProduct,
      Quantity: item.poQuantity,
      "Unit Price": item.poUnitPrice,
      "Total Amount": item.poTotalAmount,
      Payment: item.poPaymentStatus,
      Delivery: item.poDeliveryStatus,
    }));

  const ensureExportRows = () => {
    if (exportRows.length) return true;
    appToast.error("No purchases available to export");
    return false;
  };

  const handleExportCurrentCsv = async () => {
    if (!ensureExportRows()) return;

    const XLSX = await loadSpreadsheetLibrary();
    const worksheet = XLSX.utils.json_to_sheet(getExportData());
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `purchase_page_${currentPage}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = async () => {
    if (!ensureExportRows()) return;

    const { jsPDF, autoTable } = await loadPdfLibraries();
    const doc = new jsPDF();
    const data = getExportData();
    const columns = Object.keys(data[0]);
    const tableRows = data.map((item) =>
      columns.map((column) =>
        column === "Unit Price" || column === "Total Amount"
          ? formatMoney(item[column])
          : item[column]
      )
    );

    autoTable(doc, {
      head: [columns],
      body: tableRows,
      startY: 20,
      styles: { fontSize: 7 },
    });
    doc.text(`Purchase Export - Page ${currentPage}`, 14, 15);
    doc.save(`purchase_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = async () => {
    if (!ensureExportRows()) return;

    const XLSX = await loadSpreadsheetLibrary();
    const worksheet = XLSX.utils.json_to_sheet(getExportData());
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Purchases");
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
    optionsLoading,
    saving,
    dateRange,
    setDateRange,
    rows,
    filtered,
    options,
    pagination,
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
