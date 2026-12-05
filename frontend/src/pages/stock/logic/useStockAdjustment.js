import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";


import {
  createStockAdjustment,
  deleteStockAdjustment,
  getStockAdjustmentOptions,
  getStockAdjustments,
  updateStockAdjustment,
} from "@/services/stockService";

import { appToast } from "@/components/ui/AppToast";
import { hasPermission } from "@/utils/permissions";
import { resolveAssetUrl } from "@/lib/api";

export const ADJUSTMENT_TYPES = [
  { value: "INCREASE", label: "Increase" },
  { value: "DECREASE", label: "Decrease" },
  { value: "DAMAGE", label: "Damage" },
  { value: "EXPIRED", label: "Expired" },
];

const TYPE_LABELS = Object.fromEntries(
  ADJUSTMENT_TYPES.map((item) => [item.value, item.label])
);

const EMPTY_OPTIONS = {
  products: [],
  batches: [],
  warehouses: [],
  stores: [],
};

const EMPTY_SUMMARY = {
  totalAdjustments: 0,
  increaseQuantity: 0,
  decreaseQuantity: 0,
  damageQuantity: 0,
  expiredQuantity: 0,
  netQuantity: 0,
};

const EMPTY_PAGINATION = {
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 1,
};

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

const toInputDate = (value) => {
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

const getRoleLabel = (user = {}) => {
  const roleName = user.role?.name || user.roleType || "";
  return roleName ? String(roleName).replaceAll("_", " ") : "";
};

const getTypeLabel = (value) =>
  TYPE_LABELS[String(value || "").toUpperCase()] ||
  String(value || "-").replaceAll("_", " ");

const mapAdjustmentRow = (item = {}) => {
  const product = item.product || {};
  const creator = item.createdBy || {};
  const quantity = Number(item.quantity || 0);
  const signedQuantity = Number(
    item.signedQuantity ??
      (String(item.type || "").toUpperCase() === "INCREASE"
        ? quantity
        : -quantity)
  );

  return {
    id: item.id,
    adjustmentId: item.id,
    productId: item.productId || product.id || "",
    productBatchId: item.productBatchId || "none",
    warehouseId: item.warehouseId || "none",
    storeId: item.storeId || "none",
    sku: product.sku || item.id,
    warehouse: item.warehouse?.name || "-",
    store: item.store?.name || "-",
    name: product.name || "-",
    image: resolveAssetUrl(product.image || "", "", "products"),
    batchNo: item.productBatch?.batchNo || "-",
    date: item.date || item.createdAt,
    formattedDate: formatDate(item.date || item.createdAt),
    person:
      creator.fullName || creator.email || item.createdById || "Unknown",
    personRole: getRoleLabel(creator),
    personImg: resolveAssetUrl(creator.avatar || "", "", "users"),
    quantity,
    signedQuantity,
    typeValue: String(item.type || "INCREASE").toUpperCase(),
    type: getTypeLabel(item.type),
    reason: item.reason || "-",
    raw: item,
  };
};

export const STOCK_ADJUSTMENT_VIEW_FIELDS = [
  { key: "name", label: "Product" },
  { key: "batchNo", label: "Batch" },
  { key: "warehouse", label: "Warehouse" },
  { key: "store", label: "Store" },
  { key: "type", label: "Adjustment Type" },
  { key: "quantity", label: "Quantity" },
  { key: "formattedDate", label: "Date" },
  { key: "reason", label: "Reason" },
  { key: "person", label: "Created By" },
];

export const getStockAdjustmentInitialData = (row = null) => ({
  productId: row?.productId || "",
  productBatchId: row?.productBatchId || "none",
  warehouseId: row?.warehouseId || "none",
  storeId: row?.storeId || "none",
  type: row?.typeValue || "INCREASE",
  quantity: row?.quantity || 1,
  date: toInputDate(row?.date || new Date()),
  reason: row?.reason === "-" ? "" : row?.reason || "",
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

export function useStockAdjustment() {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [warehouse, setWarehouse] = useState("all");
  const [store, setStore] = useState("all");
  const [type, setType] = useState("all");
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;

  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [summary, setSummary] = useState(EMPTY_SUMMARY);
  const [pagination, setPagination] = useState(EMPTY_PAGINATION);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [optionsVersion, setOptionsVersion] = useState(0);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [addOpen, setAddOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const requestSequence = useRef(0);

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
        const data = await getStockAdjustmentOptions();
        if (!active) return;

        setOptions({
          products: Array.isArray(data?.products) ? data.products : [],
          batches: Array.isArray(data?.batches) ? data.batches : [],
          warehouses: Array.isArray(data?.warehouses)
            ? data.warehouses
            : [],
          stores: Array.isArray(data?.stores) ? data.stores : [],
        });
      } catch (error) {
        console.error("Failed to load stock adjustment options", error);
        if (active) {
          appToast.error(
            error?.response?.data?.message ||
              "Failed to load stock adjustment options"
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
  }, [optionsVersion]);

  const loadAdjustments = useCallback(async () => {
    const requestId = ++requestSequence.current;

    try {
      setLoading(true);
      const data = await getStockAdjustments({
        page,
        limit: rowsPerPage,
        search: debouncedSearch || undefined,
        warehouseId: warehouse !== "all" ? warehouse : undefined,
        storeId: store !== "all" ? store : undefined,
        type: type !== "all" ? type : undefined,
        startDate: toApiDate(startDate),
        endDate: toApiDate(endDate),
      });

      if (requestId !== requestSequence.current) return;

      const nextTotalPages = Math.max(
        1,
        Number(data?.pagination?.totalPages || 1)
      );

      if (page > nextTotalPages) {
        setPage(nextTotalPages);
        return;
      }

      const nextRows = Array.isArray(data?.adjustments)
        ? data.adjustments.map(mapAdjustmentRow)
        : [];

      setRows(nextRows);
      setSummary({
        ...EMPTY_SUMMARY,
        ...(data?.summary || {}),
      });
      setPagination({
        total: Number(data?.pagination?.total || 0),
        page: Number(data?.pagination?.page || page),
        limit: Number(data?.pagination?.limit || rowsPerPage),
        totalPages: nextTotalPages,
      });
      setSelectedIds((previous) =>
        previous.filter((id) => nextRows.some((row) => row.id === id))
      );
    } catch (error) {
      if (requestId !== requestSequence.current) return;
      console.error("Failed to load stock adjustments", error);
      setRows([]);
      appToast.error(
        error?.response?.data?.message || "Failed to load stock adjustments"
      );
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [
    debouncedSearch,
    endDate,
    page,
    rowsPerPage,
    startDate,
    store,
    type,
    warehouse,
  ]);

  useEffect(() => {
    loadAdjustments();
  }, [loadAdjustments, refreshVersion]);

  const formFields = useMemo(
    () => [
      {
        name: "productId",
        label: "Product",
        type: "select",
        required: true,
        options: options.products.map((product) => ({
          value: product.id,
          label: `${product.name} (${product.sku}) — Stock ${product.quantity}`,
        })),
      },
      {
        name: "productBatchId",
        label: "Stock Batch",
        type: "select",
        options: [
          { value: "none", label: "No batch" },
          ...options.batches.map((batch) => ({
            value: batch.id,
            label: `${batch.product?.name || "Product"} — ${batch.batchNo} (Qty ${batch.quantity})`,
          })),
        ],
      },
      {
        name: "warehouseId",
        label: "Warehouse",
        type: "select",
        options: [
          { value: "none", label: "Use product/batch warehouse" },
          ...options.warehouses.map((item) => ({
            value: item.id,
            label: item.name,
          })),
        ],
      },
      {
        name: "storeId",
        label: "Store",
        type: "select",
        options: [
          { value: "none", label: "Use product/batch store" },
          ...options.stores.map((item) => ({
            value: item.id,
            label: item.name,
          })),
        ],
      },
      {
        name: "type",
        label: "Adjustment Type",
        type: "select",
        required: true,
        options: ADJUSTMENT_TYPES,
      },
      {
        name: "quantity",
        label: "Quantity",
        type: "number",
        required: true,
      },
      {
        name: "date",
        label: "Adjustment Date",
        type: "date",
        required: true,
      },
      {
        name: "reason",
        label: "Reason",
        type: "text",
        placeholder: "Manual correction, damage, expiry...",
      },
    ],
    [options]
  );

  const validateForm = (data) => {
    if (!data.productId) {
      appToast.error("Product is required");
      return false;
    }

    const quantity = Number(data.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      appToast.error("Quantity must be a positive whole number");
      return false;
    }

    if (!data.date || Number.isNaN(new Date(data.date).getTime())) {
      appToast.error("A valid adjustment date is required");
      return false;
    }

    const selectedBatch =
      data.productBatchId && data.productBatchId !== "none"
        ? options.batches.find((batch) => batch.id === data.productBatchId)
        : null;

    if (selectedBatch && selectedBatch.productId !== data.productId) {
      appToast.error("Selected batch does not belong to the product");
      return false;
    }

    const productHasBatches = options.batches.some(
      (batch) => batch.productId === data.productId
    );
    if (productHasBatches && !selectedBatch) {
      appToast.error("Select a stock batch for this batch-managed product");
      return false;
    }

    return true;
  };

  const buildPayload = (data) => ({
    productId: data.productId,
    productBatchId:
      data.productBatchId && data.productBatchId !== "none"
        ? data.productBatchId
        : null,
    warehouseId:
      data.warehouseId && data.warehouseId !== "none"
        ? data.warehouseId
        : null,
    storeId:
      data.storeId && data.storeId !== "none" ? data.storeId : null,
    type: String(data.type || "INCREASE").toUpperCase(),
    quantity: Number(data.quantity),
    date: data.date,
    reason: String(data.reason || "").trim() || null,
  });

  const handleAddSave = async (data) => {
    if (!hasPermission("stock.adjustments.create") || saving || !validateForm(data)) return;

    try {
      setSaving(true);
      await createStockAdjustment(buildPayload(data));
      setAddOpen(false);
      if (page === 1) await loadAdjustments();
      else setPage(1);
      setOptionsVersion((previous) => previous + 1);
      appToast.success("Stock adjustment created successfully");
    } catch (error) {
      console.error("Failed to create stock adjustment", error);
      appToast.error(
        error?.response?.data?.message || "Failed to create stock adjustment"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEditSave = async (data) => {
    if (!hasPermission("stock.adjustments.update") || saving || !selectedItem?.id || !validateForm(data)) return;

    try {
      setSaving(true);
      await updateStockAdjustment(selectedItem.id, buildPayload(data));
      setEditOpen(false);
      setSelectedItem(null);
      await loadAdjustments();
      setOptionsVersion((previous) => previous + 1);
      appToast.success("Stock adjustment updated successfully");
    } catch (error) {
      console.error("Failed to update stock adjustment", error);
      appToast.error(
        error?.response?.data?.message || "Failed to update stock adjustment"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row) => {
    if (!hasPermission("stock.adjustments.delete")) return;
    const confirmed = window.confirm(
      `Reverse and delete the ${row.type.toLowerCase()} adjustment for "${row.name}"?`
    );
    if (!confirmed || !hasPermission("stock.adjustments.delete")) return;

    try {
      setDeletingId(row.id);
      await deleteStockAdjustment(row.id);

      if (rows.length === 1 && page > 1) {
        setPage((previous) => Math.max(1, previous - 1));
      } else {
        await loadAdjustments();
      }

      setOptionsVersion((previous) => previous + 1);
      appToast.success("Stock adjustment reversed and deleted");
    } catch (error) {
      console.error("Failed to delete stock adjustment", error);
      appToast.error(
        error?.response?.data?.message || "Failed to delete stock adjustment"
      );
    } finally {
      setDeletingId(null);
    }
  };

  const currentPageIds = rows.map((row) => row.id);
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

    const currentIds = new Set(currentPageIds);
    setSelectedIds((previous) =>
      previous.filter((id) => !currentIds.has(id))
    );
  };

  const handleToggleRow = (id, checked) => {
    setSelectedIds((previous) =>
      checked
        ? Array.from(new Set([...previous, id]))
        : previous.filter((item) => item !== id)
    );
  };

  const exportRows = useMemo(
    () =>
      rows.map((item) => ({
        Product: item.name,
        SKU: item.sku,
        Batch: item.batchNo,
        Warehouse: item.warehouse,
        Store: item.store,
        Type: item.type,
        Quantity: item.quantity,
        "Signed Quantity": item.signedQuantity,
        Date: item.formattedDate,
        Reason: item.reason,
        "Created By": item.person,
      })),
    [rows]
  );

  const ensureExportRows = () => {
    if (!exportRows.length) {
      appToast.error("No stock adjustments available to export");
      return false;
    }
    return true;
  };

  const handleExportPdf = async () => {
    if (!ensureExportRows()) return;

    const { jsPDF, autoTable } = await loadPdfLibraries();
    const doc = new jsPDF({ orientation: "landscape" });
    const columns = Object.keys(exportRows[0]);
    autoTable(doc, {
      head: [columns],
      body: exportRows.map((row) => columns.map((column) => row[column])),
      startY: 20,
      styles: { fontSize: 7 },
    });
    doc.text(`Stock Adjustments - Page ${page}`, 14, 15);
    doc.save(`stock_adjustments_page_${page}.pdf`);
  };

  const handleExportXls = async () => {
    if (!ensureExportRows()) return;

    const XLSX = await loadSpreadsheetLibrary();
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Stock Adjustments");
    XLSX.writeFile(workbook, `stock_adjustments_page_${page}.xlsx`);
  };

  const handleRefresh = () => {
    setSearch("");
    setDebouncedSearch("");
    setWarehouse("all");
    setStore("all");
    setType("all");
    setDateRange([null, null]);
    setPage(1);
    setRefreshVersion((previous) => previous + 1);
  };

  const currentPage = Math.min(page, pagination.totalPages);
  const pageItems = makePageList(currentPage, pagination.totalPages);

  return {
    search,
    setSearch,
    warehouse,
    setWarehouse,
    store,
    setStore,
    type,
    setType,
    dateRange,
    setDateRange,
    startDate,
    endDate,

    options,
    optionsLoading,
    summary,
    loading,
    saving,
    rows,
    paginatedRows: rows,

    rowsPerPage,
    setRowsPerPage,
    page,
    setPage,
    currentPage,
    totalPages: pagination.totalPages,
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

    viewFields: STOCK_ADJUSTMENT_VIEW_FIELDS,
    adjustmentFormFields: formFields,
    handleEditSave,
    handleAddSave,
    handleDelete,
    deletingId,

    handleExportPdf,
    handleExportXls,
    handleRefresh,
  };
}
