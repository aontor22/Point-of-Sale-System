import { useEffect, useMemo, useRef, useState } from "react";
import { getStockValuation } from "@/services/stockService";
import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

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
  { name: "category", label: "Category", type: "text", required: true },
  { name: "qty", label: "Quantity", type: "number", required: true },
  { name: "costPrice", label: "Cost Price", type: "number", required: true },
  { name: "totalPrice", label: "Total Value", type: "number" },
  { name: "status", label: "Status", type: "text" },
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
    totalPrice: qty * costPrice,
    status: item.status ? "Active" : "Inactive",
    image: resolveAssetUrl(item.image || item.imageUrl || "", "", "products"),
    raw: item,
  };
};

export function useStockValuation() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [store, setStore] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [loading, setLoading] = useState(false);

  const [rows, setRows] = useState([]);

  const fileInputRef = useRef(null);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);

  const viewFields = STOCK_VALUATION_VIEW_FIELDS;
  const formFields = STOCK_VALUATION_FORM_FIELDS;

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  const currentDate = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const loadStockValuation = async () => {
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
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadStockValuation();
    }, 300);

    return () => clearTimeout(timer);
  }, [search, category, store]);

  const filtered = rows;

  const inventoryValue = useMemo(() => {
    return filtered
      .reduce((sum, item) => {
        const qty = Number(item.qty || 0);
        const costPrice = Number(item.costPrice || 0);
        return sum + qty * costPrice;
      }, 0)
      .toFixed(2);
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

  const handleEditSave = (updated) => {
    console.log("Updated stock valuation item:", updated);
    appToast.info("Stock valuation item updated successfully");
    setEditOpen(false);
  };

  const handleAddSave = (data) => {
    console.log("New stock valuation item:", data);
    appToast.success("Stock valuation item added successfully");
    setAddOpen(false);
  };

  const handleImportClick = () => {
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

    console.log("Files selected for stock valuation import:", files);
    appToast.info("File selected successfully");
    e.target.value = "";
  };

  const handleDelete = async (item) => {
    const confirmDelete = window.confirm(
      `Are you sure you want to delete ${item.name} (${item.sku})?`
    );

    if (!confirmDelete) return;

    try {
      setDeletingId(item.sku);
      console.log("Delete request for stock valuation item:", {
        sku: item.sku,
        id: item.id,
      });
      appToast.error("Stock valuation item deleted successfully");
    } catch (err) {
      console.error("Error deleting item:", err);
      appToast.error("Failed to delete item. Please try again.");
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
