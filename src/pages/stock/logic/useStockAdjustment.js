import { useEffect, useMemo, useRef, useState } from "react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import {
  getStockAdjustments,
  createStockAdjustment,
  updateStockAdjustment,
  deleteStockAdjustment,
} from "@/services/stockService";

import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

export const STOCK_ADJUSTMENT_VIEW_FIELDS = [
  { key: "warehouse", label: "Warehouse" },
  { key: "store", label: "Store" },
  { key: "name", label: "Product Name" },
  { key: "manufacturedDate", label: "Date" },
  { key: "person", label: "Person Name" },
  { key: "qty", label: "Quantity" },
];

export const STOCK_ADJUSTMENT_FORM_FIELDS = [
  { name: "productId", label: "Product ID", type: "text", required: true },
  { name: "quantity", label: "Quantity", type: "number", required: true },
  {
    name: "type",
    label: "Adjustment Type increase or decrease",
    type: "text",
  },
  { name: "reason", label: "Reason", type: "text" },
];

const formatDate = (value) => {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getRoleLabel = (user = {}) => {
  const roleName =
    user.roleName ||
    user.role_name ||
    user.role?.name ||
    user.roleType ||
    user.role_type ||
    "";

  return roleName ? String(roleName).replaceAll("_", " ") : "";
};

const getPersonInfo = (item = {}) => {
  const user = item.updatedBy || item.updated_by || item.lastUpdatedBy || item.createdBy || {};

  return {
    name: user.fullName || user.name || user.username || user.email || "Unknown",
    role: getRoleLabel(user),
    avatar: resolveAssetUrl(user.avatar || user.image || user.photo || "", "", "users"),
  };
};

const mapAdjustmentRow = (item) => {
  const person = getPersonInfo(item);

  return {
    id: item.id,
    sku: item.sku || item.id,
    productId: item.id,
    warehouseId: item.warehouseId || "",
    storeId: item.storeId || "",
    warehouse: item.warehouse?.name || "-",
    store: item.store?.name || "-",
    name: item.name || "-",
    image: resolveAssetUrl(item.image || item.imageUrl || "", "", "products"),
    manufacturedDate: formatDate(item.updatedAt || item.createdAt),
    person: person.name,
    personRole: person.role,
    personImg: person.avatar,
    qty: item.quantity ?? 0,
    raw: item,
  };
};

export function useStockAdjustment() {
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("all");
  const [loading, setLoading] = useState(false);

  const fileInputRef = useRef(null);

  const [rows, setRows] = useState([]);

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState([]);

  const [addOpen, setAddOpen] = useState(false);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  const [deletingId, setDeletingId] = useState(null);

  const viewFields = STOCK_ADJUSTMENT_VIEW_FIELDS;
  const adjustmentFormFields = STOCK_ADJUSTMENT_FORM_FIELDS;

  const loadAdjustments = async () => {
    try {
      setLoading(true);

      const data = await getStockAdjustments({
        search,
        page: 1,
        limit: 500,
        ...(warehouse !== "all" && { warehouseId: warehouse }),
      });

      setRows((data.stocks || []).map(mapAdjustmentRow));
    } catch (error) {
      console.error("Failed to load stock adjustments", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load stock adjustments");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadAdjustments();
    }, 300);

    return () => clearTimeout(timer);
  }, [search, warehouse]);

  const filtered = rows;

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;

  const paginatedRows = useMemo(() => {
    return filtered.slice(startIndex, endIndex);
  }, [filtered, startIndex, endIndex]);

  const currentPageIds = paginatedRows.map((r) => r.sku);

  const allSelectedOnPage =
    currentPageIds.length > 0 &&
    currentPageIds.every((id) => selectedIds.includes(id));

  const someSelectedOnPage =
    currentPageIds.some((id) => selectedIds.includes(id)) &&
    !allSelectedOnPage;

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

  const handleEditSave = async (updated) => {
    try {
      if (!selectedItem?.id) return;

      const adjustment = await updateStockAdjustment(selectedItem.id, {
        quantity: updated.quantity ?? updated.qty,
        warehouseId: updated.warehouseId,
        storeId: updated.storeId,
      });

      const mapped = mapAdjustmentRow(adjustment);

      setRows((prev) =>
        prev.map((item) => (item.id === selectedItem.id ? mapped : item))
      );

      appToast.info("Stock adjustment updated successfully");
      setEditOpen(false);
    } catch (error) {
      console.error("Failed to update stock adjustment", error);
      appToast.error(error?.response?.data?.message || "Failed to update stock adjustment");
    }
  };

  const handleAddSave = async (data) => {
    try {
      const adjustment = await createStockAdjustment({
        productId: data.productId,
        quantity: data.quantity,
        type: data.type || "increase",
        reason: data.reason,
      });

      setRows((prev) => [mapAdjustmentRow(adjustment), ...prev]);
      appToast.success("Stock adjustment created successfully");
      setAddOpen(false);
    } catch (error) {
      console.error("Failed to create stock adjustment", error);
      appToast.error(error?.response?.data?.message || "Failed to create stock adjustment");
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    const row = rows.find((item) => item.sku === rowId || item.id === rowId);
    const id = row?.id || rowId;

    const ok = window.confirm(
      labelForConfirm
        ? `Are you sure you want to delete "${labelForConfirm}"?`
        : "Are you sure you want to delete this item?"
    );

    if (!ok) return;

    try {
      setDeletingId(rowId);
      await deleteStockAdjustment(id);
      setRows((prev) => prev.filter((item) => item.id !== id));
      appToast.error("Stock adjustment deleted successfully");
    } catch (err) {
      console.error("Delete failed:", err);
      appToast.error("Failed to delete item. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const makePageList = () => {
    const pages = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
    } else {
      pages.push(1);
      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);

      if (start > 2) pages.push("ellipsis-start");
      for (let i = start; i <= end; i += 1) pages.push(i);
      if (end < totalPages - 1) pages.push("ellipsis-end");

      pages.push(totalPages);
    }

    return pages;
  };

  const pageItems = makePageList();

  const handleExportPdf = () => {
    const doc = new jsPDF();

    const tableColumn = ["Warehouse", "Store", "Product", "Date", "Person", "Qty"];

    const tableRows = filtered.map((item) => [
      item.warehouse,
      item.store,
      item.name,
      item.manufacturedDate,
      item.person,
      item.qty,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 20,
    });

    doc.text(`Stock Adjustment Export (${filtered.length} items)`, 14, 15);
    doc.save("stock_adjustment.pdf");
  };

  const handleExportXls = () => {
    const data = filtered.map((item) => ({
      Warehouse: item.warehouse,
      Store: item.store,
      Product: item.name,
      Date: item.manufacturedDate,
      Person: item.person,
      Qty: item.qty,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "StockAdjustment");

    XLSX.writeFile(workbook, "stock_adjustment.xlsx");
  };

  const handleRefresh = () => {
    setSearch("");
    setWarehouse("all");
    setPage(1);
    loadAdjustments();
  };

  const handleAddClick = () => {
    setSelectedItem(null);
    setAddOpen(true);
  };

  const handleFileChange = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const allowedExt = /\.(csv|xls|xlsx|pdf)$/i;
    const invalid = files.some((file) => !allowedExt.test(file.name));

    if (invalid) {
      appToast.warning("Only CSV, XLS, XLSX and PDF files are allowed.");
      e.target.value = "";
      return;
    }

    console.log("Files selected for stock adjustment import:", files);
    appToast.info("File selected successfully");
    e.target.value = "";
  };

  return {
    search,
    setSearch,
    warehouse,
    setWarehouse,
    loading,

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
    addOpen,
    setAddOpen,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,

    viewFields,
    adjustmentFormFields,
    handleEditSave,
    handleAddSave,

    handleExportPdf,
    handleExportXls,
    handleRefresh,

    fileInputRef,
    handleFileChange,
    handleAddClick,
    handleDelete,
    deletingId,
  };
}
