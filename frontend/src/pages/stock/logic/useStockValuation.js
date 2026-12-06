import { useCallback, useEffect, useMemo, useState } from "react";

import {
  getStockValuation,
  revalueStockValuation,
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
  { name: "name", label: "Product Name", type: "text", disabled: true },
  { name: "sku", label: "SKU", type: "text", disabled: true },
  { name: "qty", label: "Quantity", type: "number", disabled: true },
  {
    name: "costPrice",
    label: "New Cost Price",
    type: "number",
    required: true,
    min: 0,
    step: "0.01",
  },
  {
    name: "reason",
    label: "Revaluation Reason",
    type: "text",
    required: true,
    maxLength: 250,
    placeholder: "Reason for changing inventory cost",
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

const makeRequestId = () => {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `revalue-${Date.now()}-${Math.random().toString(16).slice(2)}`;
};

export function useStockValuation() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [store, setStore] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState([]);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);
  const [inventoryValue, setInventoryValue] = useState(0);

  const viewFields = STOCK_VALUATION_VIEW_FIELDS;
  const formFields = STOCK_VALUATION_FORM_FIELDS;

  const currentDate = new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const loadStockValuation = useCallback(async () => {
    if (!hasPermission("stock.valuation.view")) return;
    try {
      setLoading(true);
      const data = await getStockValuation({
        search,
        page,
        limit: rowsPerPage,
        ...(category !== "all" && { categoryId: category }),
        ...(store !== "all" && { status: store }),
      });

      setRows((data.products || []).map(mapValuationRow));
      setInventoryValue(Number(data.inventoryValue || 0));
      setTotalPages(Math.max(1, Number(data.pagination?.totalPages || 1)));
    } catch (error) {
      console.error("Failed to load stock valuation", error);
      setRows([]);
      appToast.error(
        error?.response?.data?.message || "Failed to load stock valuation"
      );
    } finally {
      setLoading(false);
    }
  }, [category, page, rowsPerPage, search, store]);

  useEffect(() => {
    const timer = setTimeout(loadStockValuation, 300);
    return () => clearTimeout(timer);
  }, [loadStockValuation]);

  useEffect(() => {
    setPage(1);
  }, [search, category, store, rowsPerPage]);

  const currentPage = Math.min(page, totalPages);
  const paginatedRows = rows;

  const pageItems = useMemo(() => {
    const pages = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
      return pages;
    }

    pages.push(1);
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);
    if (start > 2) pages.push("ellipsis-start");
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (end < totalPages - 1) pages.push("ellipsis-end");
    pages.push(totalPages);
    return pages;
  }, [currentPage, totalPages]);

  const currentPageIds = paginatedRows.map((row) => row.sku);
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
    setSelectedIds((previous) => {
      if (checked) {
        return previous.includes(id) ? previous : [...previous, id];
      }
      return previous.filter((item) => item !== id);
    });
  };

  const handleEditSave = async (updated) => {
    if (!hasPermission("stock.valuation.view") || !hasPermission("stock.valuation.revalue")) {
      appToast.error("You do not have permission to revalue stock.");
      return;
    }
    if (saving || !selectedItem?.id) return;

    const costPrice = Number(updated.costPrice);
    const reason = String(updated.reason || "").trim();
    if (!Number.isFinite(costPrice) || costPrice < 0) {
      appToast.error("New cost price must be a non-negative number");
      return;
    }
    if (reason.length < 3) {
      appToast.error("A revaluation reason is required");
      return;
    }

    try {
      setSaving(true);
      const result = await revalueStockValuation(selectedItem.id, {
        costPrice,
        reason,
        requestId: makeRequestId(),
      });
      const mapped = mapValuationRow(result.product);
      setRows((previous) =>
        previous.map((item) => (item.id === selectedItem.id ? mapped : item))
      );
      setInventoryValue((previous) =>
        previous - selectedItem.totalPrice + mapped.totalPrice
      );
      setEditOpen(false);
      setSelectedItem(null);
      appToast.success("Inventory cost revalued successfully");
    } catch (error) {
      console.error("Failed to revalue stock", error);
      appToast.error(
        error?.response?.data?.message || "Failed to revalue inventory cost"
      );
    } finally {
      setSaving(false);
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
    viewFields,
    formFields,
    handleEditSave,
    reload: loadStockValuation,
  };
}
