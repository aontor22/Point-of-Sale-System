import { useEffect, useMemo, useRef, useState } from "react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import {
  getManageStock,
  updateManageStock,
  deleteManageStock,
} from "@/services/stockService";

import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

export const MANAGE_STOCK_VIEW_FIELDS = [
  { key: "warehouse", label: "Warehouse" },
  { key: "store", label: "Store" },
  { key: "name", label: "Product Name" },
  { key: "manufacturedDate", label: "Date" },
  { key: "person", label: "Person Name" },
  { key: "qty", label: "Quantity" },
];

export const MANAGE_STOCK_FORM_FIELDS = [
  { name: "warehouse", label: "Warehouse", type: "text" },
  { name: "store", label: "Store", type: "text" },
  { name: "name", label: "Product Name", type: "text", required: true },
  { name: "manufacturedDate", label: "Date", type: "text" },
  { name: "person", label: "Person Name", type: "text" },
  { name: "qty", label: "Quantity", type: "number" },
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

const mapStockRow = (item) => {
  const person = getPersonInfo(item);

  return {
    id: item.id,
    sku: item.sku || item.id,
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

export function useManageStock() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [store, setStore] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [loading, setLoading] = useState(false);

  const [rows, setRows] = useState([]);

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const [selectedSkus, setSelectedSkus] = useState([]);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [deletingId, setDeletingId] = useState(null);

  const fileInputRef = useRef(null);

  const viewFields = MANAGE_STOCK_VIEW_FIELDS;
  const formFields = MANAGE_STOCK_FORM_FIELDS;

  const loadManageStock = async () => {
    try {
      setLoading(true);

      const data = await getManageStock({
        search,
        page: 1,
        limit: 500,
        ...(store !== "all" && { storeId: store }),
        ...(warehouse !== "all" && { warehouseId: warehouse }),
      });

      setRows((data.stocks || []).map(mapStockRow));
    } catch (error) {
      console.error("Failed to load manage stock", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load manage stock");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadManageStock();
    }, 300);

    return () => clearTimeout(timer);
  }, [search, store, warehouse]);

  const filtered = rows;

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;

  const paginatedRows = useMemo(() => {
    return filtered.slice(startIndex, endIndex);
  }, [filtered, startIndex, endIndex]);

  const allSelectedOnPage =
    paginatedRows.length > 0 &&
    paginatedRows.every((r) => selectedSkus.includes(r.sku));

  const someSelectedOnPage =
    paginatedRows.some((r) => selectedSkus.includes(r.sku)) &&
    !allSelectedOnPage;

  const handleEditSave = async (updated) => {
    try {
      if (!selectedItem?.id) return;

      const payload = {
        quantity: updated.qty ?? updated.quantity,
        storeId: updated.storeId,
        warehouseId: updated.warehouseId,
      };

      const stock = await updateManageStock(selectedItem.id, payload);
      const mapped = mapStockRow(stock);

      setRows((prev) =>
        prev.map((item) => (item.id === selectedItem.id ? mapped : item))
      );

      appToast.info("Stock updated successfully");
      setEditOpen(false);
    } catch (error) {
      console.error("Failed to update manage stock", error);
      appToast.error(error?.response?.data?.message || "Failed to update stock");
    }
  };

  const handleAddSave = (data) => {
    console.log("New manage stock item", data);
    appToast.success("Stock item added successfully");
    setAddOpen(false);
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    const row = rows.find((item) => item.sku === rowId || item.id === rowId);
    const stockId = row?.id || rowId;

    const ok = window.confirm(
      labelForConfirm
        ? `Are you sure you want to delete "${labelForConfirm}"?`
        : "Are you sure you want to delete this item?"
    );

    if (!ok) return;

    try {
      setDeletingId(rowId);
      await deleteManageStock(stockId);
      setRows((prev) => prev.filter((item) => item.id !== stockId));
      appToast.error("Stock item deleted successfully");
    } catch (err) {
      console.error("Delete failed:", err);
      appToast.error("Failed to delete item. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const handleImportButtonClick = () => {
    fileInputRef.current?.click();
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

    console.log("Files selected for import:", files);
    appToast.info("File selected successfully");
    e.target.value = "";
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

    doc.text(`Manage Stock Export (${filtered.length} items)`, 14, 15);
    doc.save("manage_stock.pdf");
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
    XLSX.utils.book_append_sheet(workbook, worksheet, "ManageStock");

    XLSX.writeFile(workbook, "manage_stock.xlsx");
  };

  const handleRefresh = () => {
    setSearch("");
    setCategory("all");
    setStore("all");
    setWarehouse("all");
    setPage(1);
    loadManageStock();
  };

  return {
    search,
    setSearch,
    category,
    setCategory,
    store,
    setStore,
    warehouse,
    setWarehouse,
    loading,
    filtered,

    rowsPerPage,
    setRowsPerPage,
    page,
    setPage,
    totalPages,
    currentPage,
    paginatedRows,
    pageItems,

    selectedSkus,
    setSelectedSkus,
    allSelectedOnPage,
    someSelectedOnPage,

    selectedItem,
    setSelectedItem,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,
    addOpen,
    setAddOpen,

    viewFields,
    formFields,
    handleEditSave,
    handleAddSave,

    handleExportPdf,
    handleExportXls,
    handleRefresh,

    fileInputRef,
    handleImportButtonClick,
    handleFileChange,
    handleDelete,
    deletingId,
  };
}
