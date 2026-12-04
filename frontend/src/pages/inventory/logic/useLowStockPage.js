import { useCallback, useEffect, useRef, useState } from "react";

import {
  deleteProduct,
  getLowStockProducts,
  updateProduct,
} from "@/services/productService";

import { useEntityModals } from "@/hooks/useEntityModals";
import { can } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

const mapProductRow = (product) => {
  return {
    id: product.id,
    warehouseId: product.warehouseId || "",
    storeId: product.storeId || "",
    categoryId: product.categoryId || "",

    warehouse: product.warehouse?.name || "-",
    store: product.store?.name || "-",
    name: product.name || "-",
    category: product.category?.name || "-",
    sku: product.sku || "-",
    qty: product.quantity ?? 0,
    qtyAlert: product.quantityAlert ?? 0,
    image: resolveAssetUrl(product.image || product.imageUrl || "", "", "products"),

    raw: product,
  };
};

export function useProductsPage() {
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [store, setStore] = useState("all");
  const [warehouse, setWarehouse] = useState("all");
  const [loading, setLoading] = useState(false);

  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;

  const [rows, setRows] = useState([]);

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({ total: 0, totalPages: 1 });
  const [refreshKey, setRefreshKey] = useState(0);
  const requestIdRef = useRef(0);

  const [selectedSkus, setSelectedSkus] = useState([]);
  const [deletingId, setDeletingId] = useState(null);

  const {
    selectedItem: selectedProduct,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,
    openView,
    openEdit,
  } = useEntityModals();

  const loadLowStockProducts = useCallback(async () => {
    if (!can("products.low-stock.view")) return;
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);

      const data = await getLowStockProducts({
        search,
        page,
        limit: rowsPerPage,
        ...(category !== "all" && { categoryId: category }),
        ...(store !== "all" && { storeId: store }),
        ...(warehouse !== "all" && { warehouseId: warehouse }),
      });

      if (requestId !== requestIdRef.current) return;
      setRows((data.products || []).map(mapProductRow));
      setPagination({
        total: Number(data?.pagination?.total || 0),
        totalPages: Math.max(1, Number(data?.pagination?.totalPages || 1)),
      });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      console.error("Failed to load low stock products", error);
      setRows([]);
      setPagination({ total: 0, totalPages: 1 });
      appToast.error(error.response?.data?.message || "Failed to load low stock products");
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [category, page, rowsPerPage, search, store, warehouse]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadLowStockProducts();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadLowStockProducts, refreshKey]);

  useEffect(() => {
    setPage(1);
  }, [search, category, store, warehouse, rowsPerPage]);

  const filtered = rows;
  const totalPages = pagination.totalPages;
  const currentPage = Math.min(page, totalPages);
  const paginatedRows = rows;

  const allSelectedOnPage =
    paginatedRows.length > 0 &&
    paginatedRows.every((r) => selectedSkus.includes(r.sku));

  const someSelectedOnPage =
    paginatedRows.some((r) => selectedSkus.includes(r.sku)) &&
    !allSelectedOnPage;

  const viewFields = [
    { key: "warehouse", label: "Warehouse" },
    { key: "store", label: "Store" },
    { key: "name", label: "Product Name" },
    { key: "category", label: "Category" },
    { key: "sku", label: "SKU" },
    { key: "qty", label: "Quantity" },
    { key: "qtyAlert", label: "Qty Alert" },
  ];

  const formFields = [
    { name: "warehouse", label: "Warehouse", type: "text" },
    { name: "store", label: "Store", type: "text" },
    { name: "name", label: "Product Name", type: "text", required: true },
    { name: "category", label: "Category", type: "text" },
    { name: "sku", label: "SKU", type: "text", required: true },
    { name: "qty", label: "Quantity", type: "number" },
    { name: "qtyAlert", label: "Qty Alert", type: "number" },
  ];

  const handleEditSave = async (updated) => {
    if (!can("products.low-stock.view") || !can("products.update")) return;
    const productId = updated.raw?.id || updated.id;

    if (!productId) {
      appToast.warning("Product not found");
      return;
    }

    try {
      const payload = {
        ...updated.raw,
        name: updated.name,
        sku: updated.sku,
        quantity: Number(updated.qty || 0),
        quantityAlert: Number(updated.qtyAlert || 0),
      };

      await updateProduct(productId, payload);

      appToast.info("Low stock product updated successfully");

      setRefreshKey((value) => value + 1);
      setEditOpen(false);
    } catch (error) {
      console.error("Failed to update low stock product:", error);
      appToast.error(error.response?.data?.message || "Failed to update product");
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    if (!can("products.low-stock.view") || !can("products.delete")) return;
    const row = rows.find((item) => item.sku === rowId || item.id === rowId);
    const productId = row?.id;

    if (!productId) {
      appToast.warning("Product not found");
      return;
    }

    const ok = window.confirm(
      labelForConfirm
        ? `Are you sure you want to delete "${labelForConfirm}"?`
        : "Are you sure you want to delete this item?"
    );

    if (!ok || !can("products.low-stock.view") || !can("products.delete")) return;

    try {
      setDeletingId(rowId);
      await deleteProduct(productId);
      setRefreshKey((value) => value + 1);
      appToast.error("Low stock product deleted successfully");
    } catch (err) {
      console.error("Delete failed:", err);
      appToast.error(err.response?.data?.message || "Failed to delete item. Please try again.");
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
    currentPage,
    totalPages,
    pageItems,
    setPage,
    paginatedRows,

    selectedSkus,
    setSelectedSkus,
    allSelectedOnPage,
    someSelectedOnPage,

    selectedProduct,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,
    openView,
    openEdit,

    viewFields,
    formFields,
    handleEditSave,

    handleDelete,
    deletingId,

    startDate,
    endDate,
    setDateRange,
  };
}
