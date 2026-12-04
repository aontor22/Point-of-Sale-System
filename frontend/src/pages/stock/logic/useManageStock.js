import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";


import {
  createManageStock,
  importManageStock,
  getManageStock,
  updateManageStock,
  deleteManageStock,
} from "@/services/stockService";

import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";
import { getStoredUser, hasPermission } from "@/utils/permissions";

export const MANAGE_STOCK_VIEW_FIELDS = [
  { key: "warehouse", label: "Warehouse" },
  { key: "store", label: "Store" },
  { key: "name", label: "Product Name" },
  { key: "manufacturedDate", label: "Date" },
  { key: "person", label: "Person Name" },
  { key: "qty", label: "Quantity" },
];

export const MANAGE_STOCK_FORM_FIELDS = [
  { name: "name", label: "Product Name", type: "text", required: true },
  { name: "sku", label: "SKU", type: "text", required: true },
  { name: "categoryId", label: "Category", type: "select", required: true },
  { name: "warehouseId", label: "Warehouse", type: "select" },
  { name: "storeId", label: "Store", type: "select" },
  { name: "qty", label: "Quantity", type: "number", required: true, min: 0 },
  {
    name: "costPrice",
    label: "Cost Price",
    type: "number",
    required: true,
    min: 0,
    step: "0.01",
    disabled: (data) => Boolean(data.id) && Number(data.qty || 0) > 0,
  },
  {
    name: "price",
    label: "Selling Price",
    type: "number",
    required: true,
    min: 0,
    step: "0.01",
  },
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
    categoryId: item.categoryId || "",
    warehouse: item.warehouse?.name || "-",
    store: item.store?.name || "-",
    name: item.name || "-",
    image: resolveAssetUrl(item.image || item.imageUrl || "", "", "products"),
    manufacturedDate: formatDate(item.updatedAt || item.createdAt),
    person: person.name,
    personRole: person.role,
    personImg: person.avatar,
    qty: item.quantity ?? 0,
    costPrice: Number(item.costPrice || 0),
    price: Number(item.price || 0),
    raw: item,
  };
};

export function useManageStock(formOptions = {}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [store, setStore] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [rows, setRows] = useState([]);

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [serverTotalPages, setServerTotalPages] = useState(1);

  const [selectedSkus, setSelectedSkus] = useState([]);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [deletingId, setDeletingId] = useState(null);

  const fileInputRef = useRef(null);

  const viewFields = MANAGE_STOCK_VIEW_FIELDS;
  const formFields = useMemo(
    () =>
      MANAGE_STOCK_FORM_FIELDS.map((field) => {
        if (field.name === "categoryId") {
          return {
            ...field,
            options: (formOptions.categories || []).map((item) => ({
              value: item.id,
              label: item.name,
            })),
          };
        }

        if (field.name === "warehouseId") {
          return {
            ...field,
            options: [
              { value: "none", label: "No warehouse" },
              ...(formOptions.warehouses || []).map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ],
          };
        }

        if (field.name === "storeId") {
          return {
            ...field,
            options: [
              { value: "none", label: "No store" },
              ...(formOptions.stores || []).map((item) => ({
                value: item.id,
                label: item.name,
              })),
            ],
          };
        }

        return field;
      }),
    [formOptions.categories, formOptions.stores, formOptions.warehouses]
  );

  const loadManageStock = useCallback(async () => {
    try {
      setLoading(true);

      const data = await getManageStock({
        search,
        page,
        limit: rowsPerPage,
        ...(category !== "all" && { categoryId: category }),
        ...(store !== "all" && { storeId: store }),
        ...(warehouse !== "all" && { warehouseId: warehouse }),
      });

      setRows((data.stocks || []).map(mapStockRow));
      setServerTotalPages(Math.max(1, Number(data.pagination?.totalPages || 1)));
    } catch (error) {
      console.error("Failed to load manage stock", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load manage stock");
    } finally {
      setLoading(false);
    }
  }, [category, page, rowsPerPage, search, store, warehouse]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadManageStock();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadManageStock]);

  useEffect(() => {
    setPage(1);
  }, [category, search, store, warehouse, rowsPerPage]);

  const filtered = rows;

  const totalPages = serverTotalPages;
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = rows;

  const allSelectedOnPage =
    paginatedRows.length > 0 &&
    paginatedRows.every((r) => selectedSkus.includes(r.sku));

  const someSelectedOnPage =
    paginatedRows.some((r) => selectedSkus.includes(r.sku)) &&
    !allSelectedOnPage;

  const validateProductForm = (data) => {
    if (!String(data.name || "").trim()) {
      appToast.error("Product name is required");
      return false;
    }

    if (!String(data.sku || "").trim()) {
      appToast.error("SKU is required");
      return false;
    }

    if (!data.categoryId) {
      appToast.error("Category is required");
      return false;
    }

    const quantity = Number(data.qty ?? data.quantity);
    if (!Number.isInteger(quantity) || quantity < 0) {
      appToast.error("Quantity must be a non-negative whole number");
      return false;
    }

    const costPrice = Number(data.costPrice);
    const price = Number(data.price);
    if (!Number.isFinite(costPrice) || costPrice < 0) {
      appToast.error("Cost price must be a non-negative number");
      return false;
    }
    if (!Number.isFinite(price) || price < 0) {
      appToast.error("Selling price must be a non-negative number");
      return false;
    }

    return true;
  };

  const buildProductPayload = (data) => ({
    name: String(data.name || "").trim(),
    sku: String(data.sku || "").trim(),
    categoryId: data.categoryId,
    warehouseId:
      data.warehouseId && data.warehouseId !== "none"
        ? data.warehouseId
        : null,
    storeId: data.storeId && data.storeId !== "none" ? data.storeId : null,
    quantity: Number(data.qty ?? data.quantity),
    costPrice: Number(data.costPrice),
    price: Number(data.price),
  });

  const handleEditSave = async (updated) => {
    if (!hasPermission("products.update") || !hasPermission("stock.manage.update")) {
      appToast.error("You do not have permission to update products.");
      return;
    }

    if (saving || !selectedItem?.id || !validateProductForm(updated)) return;

    try {
      setSaving(true);
      const stock = await updateManageStock(
        selectedItem.id,
        buildProductPayload(updated)
      );
      const mapped = mapStockRow(stock);

      setRows((prev) =>
        prev.map((item) => (item.id === selectedItem.id ? mapped : item))
      );

      appToast.success("Stock updated successfully");
      setEditOpen(false);
      setSelectedItem(null);
    } catch (error) {
      console.error("Failed to update manage stock", error);
      appToast.error(error?.response?.data?.message || "Failed to update stock");
    } finally {
      setSaving(false);
    }
  };

  const handleAddSave = async (data) => {
    if (!hasPermission("products.create")) {
      appToast.error("You do not have permission to create products.");
      return;
    }

    if (saving || !validateProductForm(data)) return;

    try {
      setSaving(true);
      const stock = await createManageStock(buildProductPayload(data));
      setRows((previous) => [mapStockRow(stock), ...previous].slice(0, rowsPerPage));
      await loadManageStock();
      setAddOpen(false);
      appToast.success("Stock item added successfully");
    } catch (error) {
      console.error("Failed to add manage stock", error);
      appToast.error(
        error?.response?.data?.message || "Failed to add stock item"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    if (!hasPermission("products.delete")) {
      appToast.error("You do not have permission to delete products.");
      return;
    }

    const row = rows.find((item) => item.sku === rowId || item.id === rowId);
    const stockId = row?.id || rowId;

    const ok = window.confirm(
      labelForConfirm
        ? `Are you sure you want to delete "${labelForConfirm}"?`
        : "Are you sure you want to delete this item?"
    );

    if (!ok || !hasPermission("products.delete")) return;

    try {
      setDeletingId(rowId);
      await deleteManageStock(stockId);
      setRows((prev) => prev.filter((item) => item.id !== stockId));
      await loadManageStock();
      setSelectedSkus((prev) => prev.filter((sku) => sku !== row?.sku));
      appToast.success("Stock item deleted successfully");
    } catch (err) {
      console.error("Delete failed:", err);
      appToast.error(
        err?.response?.data?.message || "Failed to delete item. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleImportButtonClick = () => {
    if (!hasPermission("products.import")) {
      appToast.error("You do not have permission to import products.");
      return;
    }

    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
    if (!hasPermission("products.import") || !hasPermission("stock.manage.view")) {
      e.target.value = "";
      return;
    }
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const allowedExt = /\.(csv|xls|xlsx)$/i;
    const invalid = files.some((file) => !allowedExt.test(file.name));

    if (invalid) {
      appToast.warning("Only CSV, XLS and XLSX files are allowed.");
      e.target.value = "";
      return;
    }

    try {
      const formData = new FormData();
      formData.append("file", files[0]);

      const result = await importManageStock(formData);
      await loadManageStock();

      const imported = Number(result?.data?.imported || 0);
      const failed = Number(result?.data?.failed || 0);
      if (!imported && failed) {
        appToast.error(`No products imported; ${failed} row(s) failed`);
      } else if (failed) {
        appToast.warning(
          `${imported} product(s) imported; ${failed} row(s) failed`
        );
      } else {
        appToast.success(`${imported} product(s) imported successfully`);
      }
    } catch (error) {
      console.error("Failed to import manage stock", error);
      appToast.error(
        error?.response?.data?.message || "Failed to import stock items"
      );
    } finally {
      e.target.value = "";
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

  const createExportGuard = () => {
    const owner = getStoredUser();
    return () => {
      const current = getStoredUser();
      return Boolean(owner?.id && owner.id === current?.id && owner.companyId === current.companyId && owner.authVersion === current.authVersion && hasPermission("stock.manage.view", current) && hasPermission("stock.manage.export", current));
    };
  };
  const handleExportPdf = async () => {
    const allowed = createExportGuard();
    if (!allowed()) return;
    const { jsPDF, autoTable } = await loadPdfLibraries();
    if (!allowed()) return;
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
    if (allowed()) doc.save("manage_stock.pdf");
  };

  const handleExportXls = async () => {
    const allowed = createExportGuard();
    if (!allowed()) return;
    const data = filtered.map((item) => ({
      Warehouse: item.warehouse,
      Store: item.store,
      Product: item.name,
      Date: item.manufacturedDate,
      Person: item.person,
      Qty: item.qty,
    }));

    const XLSX = await loadSpreadsheetLibrary();
    if (!allowed()) return;
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "ManageStock");

    if (allowed()) XLSX.writeFile(workbook, "manage_stock.xlsx");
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
    saving,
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
