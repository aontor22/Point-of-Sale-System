import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createStockValuation,
  deleteStockValuation,
  getStockValuation,
  importStockValuation,
  updateStockValuation,
} from "@/services/stockService";
import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";
import { hasPermission } from "@/utils/permissions";

export const STOCK_VALUATION_VIEW_FIELDS = [
  { key: "name", label: "Product Name" },
  { key: "sku", label: "SKU" },
  { key: "category", label: "Category" },
  { key: "qty", label: "Quantity" },
  { key: "costPrice", label: "Cost Price" },
  { key: "totalPrice", label: "Total Value" },
  { key: "status", label: "Status" },
];

export const STOCK_VALUATION_FORM_FIELDS = [
  { name: "name", label: "Product Name", type: "text", required: true },
  { name: "sku", label: "SKU", type: "text", required: true },
  { name: "categoryId", label: "Category", type: "select", required: true },
  {
    name: "qty",
    label: "Quantity",
    type: "number",
    required: true,
    min: 0,
  },
  {
    name: "costPrice",
    label: "Cost Price",
    type: "number",
    required: true,
    min: 0,
    step: "0.01",
  },
  {
    name: "price",
    label: "Selling Price",
    type: "number",
    required: true,
    min: 0,
    step: "0.01",
  },
  {
    name: "status",
    label: "Status",
    type: "select",
    options: [
      { value: "Active", label: "Active" },
      { value: "Inactive", label: "Inactive" },
    ],
  },
];

const mapValuationRow = (item) => {
  const qty = Number(item.quantity || 0);
  const costPrice = Number(item.costPrice || 0);

  return {
    id: item.id,
    name: item.name || "-",
    sku: item.sku || "-",
    categoryId: item.categoryId || "",
    category: item.category?.name || "-",
    qty,
    costPrice,
    price: Number(item.price || 0),
    totalPrice: qty * costPrice,
    status: item.status ? "Active" : "Inactive",
    image: resolveAssetUrl(item.image || item.imageUrl || "", "", "products"),
    raw: item,
  };
};

export function useStockValuation(formOptions = {}) {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [store, setStore] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  const [rows, setRows] = useState([]);

  const fileInputRef = useRef(null);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const viewFields = STOCK_VALUATION_VIEW_FIELDS;
  const formFields = useMemo(
    () =>
      STOCK_VALUATION_FORM_FIELDS.map((field) =>
        field.name === "categoryId"
          ? {
              ...field,
              options: (formOptions.categories || []).map((item) => ({
                value: item.id,
                label: item.name,
              })),
            }
          : field
      ),
    [formOptions.categories]
  );

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  const currentDate = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const loadStockValuation = useCallback(async () => {
    try {
      setLoading(true);

      const data = await getStockValuation({
        search,
        page: 1,
        limit: 500,
        ...(category !== "all" && { categoryId: category }),
        ...(store !== "all" && { status: store }),
      });

      setRows((data.products || []).map(mapValuationRow));
    } catch (error) {
      console.error("Failed to load stock valuation", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load stock valuation");
    } finally {
      setLoading(false);
    }
  }, [category, search, store]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStockValuation();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadStockValuation]);

  const filtered = rows;

  const inventoryValue = useMemo(() => {
    return filtered
      .reduce((sum, item) => {
        const qty = Number(item.qty || 0);
        const costPrice = Number(item.costPrice || 0);
        return sum + qty * costPrice;
      }, 0);
  }, [filtered]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;

  const paginatedRows = useMemo(() => {
    return filtered.slice(startIndex, endIndex);
  }, [filtered, startIndex, endIndex]);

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
    const costPrice = Number(data.costPrice);
    const price = Number(data.price);

    if (!Number.isInteger(quantity) || quantity < 0) {
      appToast.error("Quantity must be a non-negative whole number");
      return false;
    }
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
    quantity: Number(data.qty ?? data.quantity),
    costPrice: Number(data.costPrice),
    price: Number(data.price),
    status:
      data.status === undefined || data.status === ""
        ? true
        : String(data.status).toLowerCase() === "active" ||
          data.status === true,
  });

  const handleEditSave = async (updated) => {
    if (!hasPermission("products.update")) {
      appToast.error("You do not have permission to update products.");
      return;
    }
    if (saving || !selectedItem?.id || !validateProductForm(updated)) return;

    try {
      setSaving(true);
      const saved = await updateStockValuation(
        selectedItem.id,
        buildProductPayload(updated)
      );
      const mapped = mapValuationRow(saved);

      setRows((previous) =>
        previous.map((item) => (item.id === selectedItem.id ? mapped : item))
      );
      setEditOpen(false);
      setSelectedItem(null);
      appToast.success("Stock valuation item updated successfully");
    } catch (error) {
      console.error("Failed to update stock valuation item", error);
      appToast.error(
        error?.response?.data?.message ||
          "Failed to update stock valuation item"
      );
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
      const saved = await createStockValuation(buildProductPayload(data));
      setRows((previous) => [mapValuationRow(saved), ...previous]);
      setAddOpen(false);
      appToast.success("Stock valuation item added successfully");
    } catch (error) {
      console.error("Failed to add stock valuation item", error);
      appToast.error(
        error?.response?.data?.message || "Failed to add stock valuation item"
      );
    } finally {
      setSaving(false);
    }
  };

  const handleImportClick = () => {
    if (!hasPermission("products.create")) {
      appToast.error("You do not have permission to import products.");
      return;
    }

    fileInputRef.current?.click();
  };

  const handleFileChange = async (e) => {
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

      const result = await importStockValuation(formData);
      await loadStockValuation();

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
      console.error("Failed to import stock valuation", error);
      appToast.error(
        error?.response?.data?.message ||
          "Failed to import stock valuation items"
      );
    } finally {
      e.target.value = "";
    }
  };

  const handleDelete = async (item) => {
    if (!hasPermission("products.delete")) {
      appToast.error("You do not have permission to delete products.");
      return;
    }

    const confirmDelete = window.confirm(
      `Are you sure you want to delete ${item.name} (${item.sku})?`
    );

    if (!confirmDelete) return;

    try {
      setDeletingId(item.id);
      await deleteStockValuation(item.id);
      setRows((previous) =>
        previous.filter((row) => row.id !== item.id)
      );
      setSelectedIds((previous) =>
        previous.filter((id) => id !== item.sku)
      );
      appToast.success("Stock valuation item deleted successfully");
    } catch (err) {
      console.error("Error deleting item:", err);
      appToast.error(
        err?.response?.data?.message || "Failed to delete item. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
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

    inventoryValue,
    currentDate,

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
    editOpen,
    setEditOpen,
    addOpen,
    setAddOpen,

    deletingId,
    handleDelete,

    viewFields,
    formFields,
    handleEditSave,
    handleAddSave,

    fileInputRef,
    handleImportClick,
    handleFileChange,
  };
}
