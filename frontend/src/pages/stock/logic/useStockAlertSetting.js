import { useCallback, useEffect, useMemo, useState } from "react";

import {
  generateStockNotifications,
  getStockAlertSettings,
  updateStockAlertSetting,
} from "@/services/stockAlertService";

import { can } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

export const STOCK_ALERT_VIEW_FIELDS = [
  { key: "name", label: "Product Name" },
  { key: "sku", label: "SKU" },
  { key: "warehouse", label: "Warehouse" },
  { key: "store", label: "Store" },
  { key: "qty", label: "Current Quantity" },
  { key: "quantityAlert", label: "Alert Quantity" },
  { key: "alertStatus", label: "Alert Status" },
];

export const STOCK_ALERT_FORM_FIELDS = [
  { name: "name", label: "Product Name", type: "text", disabled: true },
  { name: "sku", label: "SKU", type: "text", disabled: true },
  { name: "qty", label: "Current Quantity", type: "number", disabled: true },
  {
    name: "quantityAlert",
    label: "Alert Quantity",
    type: "number",
    required: true,
  },
];

const mapRow = (item) => {
  const qty = Number(item.quantity || 0);
  const quantityAlert = Number(item.quantityAlert || 0);
  const isLow = qty <= quantityAlert;

  return {
    id: item.id,
    name: item.name || "-",
    sku: item.sku || "-",
    image: resolveAssetUrl(item.image || item.imageUrl || "", "", "products"),
    warehouseId: item.warehouseId || "",
    storeId: item.storeId || "",
    warehouse: item.warehouse?.name || "-",
    store: item.store?.name || "-",
    category: item.category?.name || "-",
    brand: item.brand?.name || "-",
    qty,
    quantityAlert,
    alertStatus: isLow ? "Low Stock" : "Normal",
    raw: item,
  };
};

export function useStockAlertSetting() {
  const [search, setSearch] = useState("");
  const [warehouse, setWarehouse] = useState("all");
  const [store, setStore] = useState("all");
  const [alertStatus, setAlertStatus] = useState("all");

  const [loading, setLoading] = useState(false);
  const [generatingAlerts, setGeneratingAlerts] = useState(false);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalProducts: 0,
    lowStockProducts: 0,
    normalProducts: 0,
  });

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState([]);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);

  const viewFields = STOCK_ALERT_VIEW_FIELDS;
  const formFields = STOCK_ALERT_FORM_FIELDS;

  const loadSettings = useCallback(async () => {
    if (!can("stock.alerts.view")) return;
    try {
      setLoading(true);

      const data = await getStockAlertSettings({
        search,
        page: 1,
        limit: 500,
        ...(warehouse !== "all" && { warehouseId: warehouse }),
        ...(store !== "all" && { storeId: store }),
        ...(alertStatus !== "all" && { alertStatus }),
      });

      setRows((data.settings || []).map(mapRow));
      setSummary(
        data.summary || {
          totalProducts: 0,
          lowStockProducts: 0,
          normalProducts: 0,
        }
      );
    } catch (error) {
      console.error("Failed to load stock alert settings", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load stock alert settings");
    } finally {
      setLoading(false);
    }
  }, [alertStatus, search, store, warehouse]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadSettings();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadSettings]);

  const filtered = rows;

  const totalPages = Math.max(1, Math.ceil(filtered.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);

  const startIndex = (currentPage - 1) * rowsPerPage;
  const endIndex = startIndex + rowsPerPage;

  const paginatedRows = useMemo(() => {
    return filtered.slice(startIndex, endIndex);
  }, [filtered, startIndex, endIndex]);

  const pageItems = useMemo(() => {
    const pages = [];

    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) pages.push(i);
    } else {
      pages.push(1);

      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);

      if (start > 2) pages.push("ellipsis-start");

      for (let i = start; i <= end; i += 1) pages.push(i);

      if (end < totalPages - 1) pages.push("ellipsis-end");

      pages.push(totalPages);
    }

    return pages;
  }, [currentPage, totalPages]);

  const currentPageIds = paginatedRows.map((item) => item.id);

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
    if (!can("stock.alerts.view") || !can("stock.alerts.update")) return;
    try {
      if (!selectedItem?.id) return;

      const setting = await updateStockAlertSetting(selectedItem.id, {
        quantityAlert: updated.quantityAlert,
      });

      const mapped = mapRow(setting);

      setRows((prev) =>
        prev.map((item) => (item.id === selectedItem.id ? mapped : item))
      );

      appToast.info("Stock alert updated successfully");

      setEditOpen(false);
      loadSettings();
    } catch (error) {
      console.error("Failed to update stock alert setting", error);
      appToast.error(error?.response?.data?.message || "Failed to update stock alert");
    }
  };

  const handleGenerateAlerts = async () => {
    if (!can("stock.alerts.view") || !can("stock.alerts.generate")) return;
    try {
      setGeneratingAlerts(true);
      const result = await generateStockNotifications();

      window.dispatchEvent(new CustomEvent("zensoft:topbar-refresh"));

      appToast.success(
        `${result.created} notification(s) created. ${result.skipped} duplicate notification(s) skipped.`
      );

      return result;
    } catch (error) {
      console.error("Failed to generate stock notifications", error);
      appToast.error(error?.response?.data?.message || "Failed to generate stock notifications");
      return null;
    } finally {
      setGeneratingAlerts(false);
    }
  };

  const handleRefresh = () => {
    setSearch("");
    setWarehouse("all");
    setStore("all");
    setAlertStatus("all");
    setPage(1);
    loadSettings();
  };

  return {
    search,
    setSearch,
    warehouse,
    setWarehouse,
    store,
    setStore,
    alertStatus,
    setAlertStatus,

    loading,
    generatingAlerts,
    filtered,
    summary,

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
    handleGenerateAlerts,
    handleRefresh,
  };
}
