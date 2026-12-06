import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useCallback, useEffect, useMemo, useState } from "react";


import {
  createStockTransfer,
  getStockTransferOptions,
  getStockTransfers,
} from "@/services/stockService";

import { getStoredUser, hasPermission } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";

export const STOCK_TRANSFER_VIEW_FIELDS = [
  { key: "warehouse", label: "From Warehouse" },
  { key: "toWareHouse", label: "To Warehouse" },
  { key: "products", label: "Products / Batches" },
  { key: "qtyAlert", label: "Quantity Transfer" },
  { key: "refNumber", label: "Reference Number" },
  { key: "manufacturedDate", label: "Date" },
  { key: "person", label: "Created By" },
];

export const STOCK_TRANSFER_FORM_FIELDS = [
  { name: "productId", label: "Product", type: "select", required: true },
  {
    name: "productBatchId",
    label: "Source Stock Batch",
    type: "select",
    required: true,
  },
  {
    name: "fromWarehouseId",
    label: "From Warehouse",
    type: "select",
    required: true,
  },
  {
    name: "toWarehouseId",
    label: "To Warehouse",
    type: "select",
    required: true,
  },
  {
    name: "quantity",
    label: "Quantity Transfer",
    type: "number",
    required: true,
    min: 1,
  },
  { name: "referenceNo", label: "Reference Number", type: "text" },
  { name: "date", label: "Transfer Date", type: "date", required: true },
];

const EMPTY_OPTIONS = {
  products: [],
  batches: [],
  warehouses: [],
  stores: [],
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

const toInputDate = (value = new Date()) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const getCreatorLabel = (creator = {}) =>
  creator.fullName || creator.email || creator.id || "Unknown";

const mapTransferRow = (item = {}) => {
  const transferItems = Array.isArray(item.items) ? item.items : [];
  const products = transferItems
    .map((entry) => {
      const productName = entry.product?.name || "Product";
      const sku = entry.product?.sku ? ` (${entry.product.sku})` : "";
      const batch = entry.productBatch?.batchNo
        ? ` — ${entry.productBatch.batchNo}`
        : "";
      return `${productName}${sku}${batch}`;
    })
    .join(", ");

  return {
    id: item.id,
    sku: item.id,
    warehouseId: item.fromWarehouseId || "",
    toWarehouseId: item.toWarehouseId || "",
    warehouse: item.fromWarehouse?.name || "-",
    toWareHouse: item.toWarehouse?.name || "-",
    locationQty: Number(item.itemCount ?? transferItems.length),
    qtyAlert: Number(
      item.totalQuantity ??
        transferItems.reduce(
          (sum, entry) => sum + Number(entry.quantity || 0),
          0
        )
    ),
    products: products || "-",
    refNumber: item.referenceNo || item.id,
    manufacturedDate: formatDate(item.date || item.createdAt),
    person: getCreatorLabel(item.createdBy),
    raw: item,
  };
};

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

// Exports use only the currently loaded page. Recheck identity and rights after lazy imports.
const createTransferAccessGuard = (...keys) => {
  const owner = getStoredUser();
  return () => {
    const current = getStoredUser();
    return Boolean(owner?.id && owner.id === current?.id && owner.companyId === current.companyId && owner.authVersion === current.authVersion && keys.every(key => hasPermission(key, current)));
  };
};

export function useStockTransfer() {
  const canCreate = hasPermission("stock.transfers.view") && hasPermission("stock.transfers.create");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [optionsLoading, setOptionsLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState(EMPTY_OPTIONS);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [search]);

  const loadOptions = useCallback(async () => {
    const allowed = createTransferAccessGuard("stock.transfers.view", "stock.transfers.create");
    if (!allowed()) { setOptions(EMPTY_OPTIONS); setOptionsLoading(false); return; }
    try {
      setOptionsLoading(true);
      const data = await getStockTransferOptions();
      if (!allowed()) return;
      setOptions({
        products: Array.isArray(data?.products) ? data.products : [],
        batches: Array.isArray(data?.batches) ? data.batches : [],
        warehouses: Array.isArray(data?.warehouses) ? data.warehouses : [],
        stores: Array.isArray(data?.stores) ? data.stores : [],
      });
    } catch (error) {
      console.error("Failed to load stock transfer options", error);
      setOptions(EMPTY_OPTIONS);
      appToast.error(
        error?.response?.data?.message ||
          "Failed to load stock transfer options"
      );
    } finally {
      setOptionsLoading(false);
    }
  }, []);

  const loadTransfers = useCallback(async () => {
    const allowed = createTransferAccessGuard("stock.transfers.view");
    if (!allowed()) { setRows([]); setLoading(false); return; }
    try {
      setLoading(true);
      const data = await getStockTransfers({
        search: debouncedSearch,
        page,
        limit: rowsPerPage,
      });

      if (!allowed()) return;
      setRows((data.transfers || []).map(mapTransferRow));
      setServerTotalPages(
        Math.max(1, Number(data.pagination?.totalPages || 1))
      );
    } catch (error) {
      console.error("Failed to load stock transfers", error);
      setRows([]);
      appToast.error(
        error?.response?.data?.message || "Failed to load stock transfers"
      );
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, rowsPerPage]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions, refreshVersion, canCreate]);

  useEffect(() => {
    loadTransfers();
  }, [loadTransfers, refreshVersion]);

  useEffect(() => {
    setPage(1);
  }, [rowsPerPage]);

  const transferFormFields = useMemo(() => {
    const warehouseNameById = new Map(
      options.warehouses.map((warehouse) => [warehouse.id, warehouse.name])
    );

    return STOCK_TRANSFER_FORM_FIELDS.map((field) => {
      if (field.name === "productId") {
        return {
          ...field,
          options: options.products.map((product) => ({
            value: product.id,
            label: `${product.name} (${product.sku}) — Total stock ${product.quantity}`,
          })),
          onChangeValue: (value, previous) => ({
            ...previous,
            productId: value,
            productBatchId: "",
            fromWarehouseId: "",
            toWarehouseId: "",
            quantity: 1,
          }),
        };
      }

      if (field.name === "productBatchId") {
        return {
          ...field,
          disabled: (data) => !data.productId,
          options: (data) =>
            options.batches
              .filter(
                (batch) =>
                  batch.productId === data.productId &&
                  batch.warehouseId &&
                  Number(batch.quantity || 0) > 0
              )
              .map((batch) => ({
                value: batch.id,
                label: `${batch.batchNo} — ${
                  warehouseNameById.get(batch.warehouseId) || "Warehouse"
                } — Qty ${batch.quantity}`,
              })),
          onChangeValue: (value, previous) => {
            const batch = options.batches.find((item) => item.id === value);
            return {
              ...previous,
              productBatchId: value,
              fromWarehouseId: batch?.warehouseId || "",
              toWarehouseId:
                previous.toWarehouseId === batch?.warehouseId
                  ? ""
                  : previous.toWarehouseId || "",
              quantity: Math.min(
                Math.max(1, Number(previous.quantity || 1)),
                Math.max(1, Number(batch?.quantity || 1))
              ),
            };
          },
        };
      }

      if (field.name === "fromWarehouseId") {
        return {
          ...field,
          disabled: true,
          options: options.warehouses.map((warehouse) => ({
            value: warehouse.id,
            label: warehouse.name,
          })),
        };
      }

      if (field.name === "toWarehouseId") {
        return {
          ...field,
          disabled: (data) => !data.fromWarehouseId,
          options: (data) =>
            options.warehouses
              .filter((warehouse) => warehouse.id !== data.fromWarehouseId)
              .map((warehouse) => ({
                value: warehouse.id,
                label: warehouse.name,
              })),
        };
      }

      if (field.name === "quantity") {
        return {
          ...field,
          disabled: (data) => !data.productBatchId,
          max: (data) => {
            const batch = options.batches.find(
              (item) => item.id === data.productBatchId
            );
            return Number(batch?.quantity || 1);
          },
        };
      }

      return field;
    });
  }, [options]);

  const addInitialData = useMemo(
    () => ({
      productId: "",
      productBatchId: "",
      fromWarehouseId: "",
      toWarehouseId: "",
      quantity: 1,
      referenceNo: "",
      date: toInputDate(),
    }),
    []
  );

  const validateTransfer = (data) => {
    if (!data.productId) {
      appToast.error("Product is required");
      return false;
    }

    const batch = options.batches.find(
      (item) => item.id === data.productBatchId
    );
    if (!batch || batch.productId !== data.productId) {
      appToast.error("Select a valid source stock batch");
      return false;
    }
    if (!batch.warehouseId || batch.warehouseId !== data.fromWarehouseId) {
      appToast.error("Source warehouse does not match the selected batch");
      return false;
    }
    if (!data.toWarehouseId) {
      appToast.error("Target warehouse is required");
      return false;
    }
    if (data.toWarehouseId === batch.warehouseId) {
      appToast.error("Source and target warehouses must be different");
      return false;
    }

    const quantity = Number(data.quantity);
    if (!Number.isInteger(quantity) || quantity <= 0) {
      appToast.error("Quantity must be a positive whole number");
      return false;
    }
    if (quantity > Number(batch.quantity || 0)) {
      appToast.error("Transfer quantity exceeds source batch stock");
      return false;
    }
    if (!data.date || Number.isNaN(new Date(data.date).getTime())) {
      appToast.error("A valid transfer date is required");
      return false;
    }

    return true;
  };

  const handleAddSave = async (data) => {
    if (!hasPermission("stock.transfers.view") || !hasPermission("stock.transfers.create")) return;
    if (saving || !validateTransfer(data)) return;

    try {
      setSaving(true);
      await createStockTransfer({
        productId: data.productId,
        productBatchId: data.productBatchId,
        fromWarehouseId: data.fromWarehouseId,
        toWarehouseId: data.toWarehouseId,
        quantity: Number(data.quantity),
        referenceNo: String(data.referenceNo || "").trim() || undefined,
        date: data.date,
      });

      appToast.success("Stock transfer created successfully");
      setAddOpen(false);
      setPage(1);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      console.error("Failed to create stock transfer", error);
      appToast.error(
        error?.response?.data?.message || "Failed to create stock transfer"
      );
    } finally {
      setSaving(false);
    }
  };

  const currentPage = Math.min(page, serverTotalPages);
  const totalPages = serverTotalPages;
  const paginatedRows = rows;
  const currentPageIds = paginatedRows.map((row) => row.id);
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
    } else {
      const pageIds = new Set(currentPageIds);
      setSelectedIds((previous) =>
        previous.filter((id) => !pageIds.has(id))
      );
    }
  };

  const handleToggleRow = (id, checked) => {
    setSelectedIds((previous) =>
      checked
        ? Array.from(new Set([...previous, id]))
        : previous.filter((item) => item !== id)
    );
  };

  const pageItems = makePageList(currentPage, totalPages);

  const handleExportPdf = async () => {
    const allowed = createTransferAccessGuard("stock.transfers.view", "stock.transfers.export");
    if (!allowed()) return;
    const { jsPDF, autoTable } = await loadPdfLibraries();
    if (!allowed()) return;
    const doc = new jsPDF();
    const columns = [
      "From Warehouse",
      "To Warehouse",
      "Products",
      "Quantity",
      "Reference",
      "Date",
    ];
    const body = rows.map((item) => [
      item.warehouse,
      item.toWareHouse,
      item.products,
      item.qtyAlert,
      item.refNumber,
      item.manufacturedDate,
    ]);

    autoTable(doc, { head: [columns], body, startY: 20 });
    doc.text(`Stock Transfer Export (${rows.length} items)`, 14, 15);
    doc.save("stock_transfer.pdf");
  };

  const makeExportRows = () =>
    rows.map((item) => ({
      FromWarehouse: item.warehouse,
      ToWarehouse: item.toWareHouse,
      Products: item.products,
      QuantityTransfer: item.qtyAlert,
      ReferenceNumber: item.refNumber,
      Date: item.manufacturedDate,
    }));

  const handleExportXls = async () => {
    const allowed = createTransferAccessGuard("stock.transfers.view", "stock.transfers.export");
    if (!allowed()) return;
    const XLSX = await loadSpreadsheetLibrary();
    if (!allowed()) return;
    const worksheet = XLSX.utils.json_to_sheet(makeExportRows());
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "StockTransfer");
    XLSX.writeFile(workbook, "stock_transfer.xlsx");
  };

  const handleExportCurrentCsv = async () => {
    const allowed = createTransferAccessGuard("stock.transfers.view", "stock.transfers.export");
    if (!allowed()) return;
    const XLSX = await loadSpreadsheetLibrary();
    if (!allowed()) return;
    const worksheet = XLSX.utils.json_to_sheet(makeExportRows());
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `stock_transfer_page_${currentPage}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = handleExportPdf;
  const handleExportCurrentXls = handleExportXls;

  const handleRefresh = () => {
    setSearch("");
    setPage(1);
    setRefreshVersion((value) => value + 1);
  };

  const handleAddClick = () => {
    if (!hasPermission("stock.transfers.view") || !hasPermission("stock.transfers.create")) return;
    setSelectedItem(null);
    setAddOpen(true);
  };

  return {
    canCreate,
    search,
    setSearch,
    loading,
    saving,
    optionsLoading,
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
    addOpen,
    setAddOpen,
    viewFields: STOCK_TRANSFER_VIEW_FIELDS,
    transferFormFields,
    addInitialData,
    handleAddSave,
    handleExportPdf,
    handleExportXls,
    handleExportCurrentCsv,
    handleExportCurrentPdf,
    handleExportCurrentXls,
    handleRefresh,
    handleAddClick,
  };
}
