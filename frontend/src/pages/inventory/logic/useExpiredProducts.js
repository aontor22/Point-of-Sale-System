import { createProductExportGuard } from "@/utils/productExportAccess";
import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { useEffect, useRef, useState } from "react";

import {
  deleteProduct,
  getExpiredProducts,
  updateProduct,
} from "@/services/productService";

import { useEntityModals } from "@/hooks/useEntityModals";
import { can } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";
import { resolveAssetUrl } from "@/lib/api";

const formatDisplayDate = (value) => {
  if (!value) return "-";

  return new Date(value).toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatDateInput = (value) => {
  if (!value) return "";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "";

  return date.toISOString().slice(0, 10);
};

const mapProductRow = (product) => {
  return {
    id: product.id,
    sku: product.sku || "-",
    name: product.name || "-",
    image: resolveAssetUrl(product.image || product.imageUrl || "", "", "products"),

    manufacturedDate: formatDateInput(product.manufacturedDate),
    expiredDate: formatDateInput(product.expiryDate),

    manufacturedDateDisplay: formatDisplayDate(product.manufacturedDate),
    expiredDateDisplay: formatDisplayDate(product.expiryDate),

    raw: product,
  };
};

export function useExpiredProducts() {
  const [search, setSearch] = useState("");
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

  const loadExpiredProducts = async () => {
    if (!can("products.expired.view")) return;
    const requestId = ++requestIdRef.current;
    try {
      setLoading(true);

      const data = await getExpiredProducts({
        search,
        page,
        limit: rowsPerPage,
        ...(startDate && { startDate: startDate.toISOString() }),
        ...(endDate && { endDate: endDate.toISOString() }),
      });

      if (requestId !== requestIdRef.current) return;
      setRows((data.products || []).map(mapProductRow));
      setPagination({
        total: Number(data?.pagination?.total || 0),
        totalPages: Math.max(1, Number(data?.pagination?.totalPages || 1)),
      });
    } catch (error) {
      if (requestId !== requestIdRef.current) return;
      console.error("Failed to load expired products", error);
      setRows([]);
      setPagination({ total: 0, totalPages: 1 });
      appToast.error(
        error.response?.data?.message || "Failed to load expired products"
      );
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadExpiredProducts();
    }, 300);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, startDate, endDate, page, rowsPerPage, refreshKey]);

  useEffect(() => {
    setPage(1);
  }, [search, startDate, endDate, rowsPerPage]);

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
    { key: "sku", label: "SKU" },
    { key: "name", label: "Product Name" },
    { key: "manufacturedDateDisplay", label: "Manufactured Date" },
    { key: "expiredDateDisplay", label: "Expired Date" },
  ];

  const formFields = [
    { name: "name", label: "Product Name", type: "text", required: true },
    { name: "sku", label: "SKU", type: "text", required: true },
    { name: "manufacturedDate", label: "Manufactured Date", type: "date" },
    { name: "expiredDate", label: "Expired Date", type: "date" },
  ];

  const handleEditSave = async (updated) => {
    if (!can("products.expired.view") || !can("products.update")) return;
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
        manufacturedDate: updated.manufacturedDate || null,
        expiryDate: updated.expiredDate || null,
      };

      await updateProduct(productId, payload);

      appToast.info("Expired product updated successfully");

      setRefreshKey((value) => value + 1);
      setEditOpen(false);
    } catch (error) {
      console.error("Failed to update expired product:", error);
      appToast.error(error.response?.data?.message || "Failed to update product");
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    if (!can("products.expired.view") || !can("products.delete")) return;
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

    if (!ok || !can("products.expired.view") || !can("products.delete")) return;

    try {
      setDeletingId(rowId);

      await deleteProduct(productId);
      setRefreshKey((value) => value + 1);

      appToast.error("Expired product deleted successfully");
    } catch (err) {
      console.error("Delete failed:", err);
      appToast.error(
        err.response?.data?.message || "Failed to delete item. Please try again."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const fetchAllExpiredProducts = async (allowed) => {
    if (!allowed()) return null;
    const pageSize = 100;
    const baseParams = {
      export: "1",
      search,
      ...(startDate && { startDate: startDate.toISOString() }),
      ...(endDate && { endDate: endDate.toISOString() }),
    };
    const first = await getExpiredProducts({ ...baseParams, page: 1, limit: pageSize });
    if (!allowed()) return null;
    const allRows = [...(first.products || [])];
    const totalExportPages = Math.max(1, Number(first?.pagination?.totalPages || 1));
    const concurrency = 4;

    for (let startPage = 2; startPage <= totalExportPages; startPage += concurrency) {
      if (!allowed()) return null;
      const pages = Array.from(
        { length: Math.min(concurrency, totalExportPages - startPage + 1) },
        (_, index) => startPage + index
      );
      const results = await Promise.all(
        pages.map((targetPage) =>
          getExpiredProducts({ ...baseParams, page: targetPage, limit: pageSize })
        )
      );
      results.forEach((result) => allRows.push(...(result.products || [])));
    }

    return allowed() ? allRows.map(mapProductRow) : null;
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

  const handleExportPdf = async () => {
    const allowed = createProductExportGuard("products.expired.view");
    if (!allowed()) return;
    const exportItems = await fetchAllExpiredProducts(allowed);
    if (!exportItems || !allowed()) return;
    const { jsPDF, autoTable } = await loadPdfLibraries();
    if (!allowed()) return;
    const doc = new jsPDF();

    const tableColumn = ["SKU", "Name", "Manufactured Date", "Expired Date"];
    const tableRows = exportItems.map((item) => [
      item.sku,
      item.name,
      item.manufacturedDateDisplay,
      item.expiredDateDisplay,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 20,
    });

    doc.text(`Expired Products Export (${exportItems.length} items)`, 14, 15);
    doc.save("expired-products.pdf");
  };

  const handleExportXls = async () => {
    const allowed = createProductExportGuard("products.expired.view");
    if (!allowed()) return;
    const exportItems = await fetchAllExpiredProducts(allowed);
    if (!exportItems || !allowed()) return;
    const data = exportItems.map((item) => ({
      SKU: item.sku,
      Name: item.name,
      ManufacturedDate: item.manufacturedDateDisplay,
      ExpiredDate: item.expiredDateDisplay,
    }));

    const XLSX = await loadSpreadsheetLibrary();
    if (!allowed()) return;
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "ExpiredProducts");
    XLSX.writeFile(workbook, "expired-products.xlsx");
  };

  const handleExportCurrentCsv = async () => {
    const allowed = createProductExportGuard("products.expired.view");
    if (!allowed()) return;
    const data = paginatedRows.map((item) => ({
      SKU: item.sku,
      Name: item.name,
      ManufacturedDate: item.manufacturedDateDisplay,
      ExpiredDate: item.expiredDateDisplay,
    }));

    const XLSX = await loadSpreadsheetLibrary();
    if (!allowed()) return;
    const worksheet = XLSX.utils.json_to_sheet(data);
    const csv = XLSX.utils.sheet_to_csv(worksheet);

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `expired-products_page_${currentPage}.csv`);

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = async () => {
    const allowed = createProductExportGuard("products.expired.view");
    if (!allowed()) return;
    const { jsPDF, autoTable } = await loadPdfLibraries();
    if (!allowed()) return;
    const doc = new jsPDF();

    const tableColumn = ["SKU", "Name", "Manufactured Date", "Expired Date"];
    const tableRows = paginatedRows.map((item) => [
      item.sku,
      item.name,
      item.manufacturedDateDisplay,
      item.expiredDateDisplay,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 20,
    });

    doc.text(
      `Expired Products Export - Page ${currentPage} (${paginatedRows.length} items)`,
      14,
      15
    );

    doc.save(`expired-products_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = async () => {
    const allowed = createProductExportGuard("products.expired.view");
    if (!allowed()) return;
    const data = paginatedRows.map((item) => ({
      SKU: item.sku,
      Name: item.name,
      ManufacturedDate: item.manufacturedDateDisplay,
      ExpiredDate: item.expiredDateDisplay,
    }));

    const XLSX = await loadSpreadsheetLibrary();
    if (!allowed()) return;
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(workbook, worksheet, "ExpiredProductsPage");
    XLSX.writeFile(workbook, `expired-products_page_${currentPage}.xlsx`);
  };

  const handleRefresh = () => {
    setSearch("");
    setPage(1);
    setSelectedSkus([]);
    loadExpiredProducts();
  };

  return {
    search,
    setSearch,
    loading,
    filtered,

    rowsPerPage,
    setRowsPerPage,
    page,
    setPage,
    totalPages,
    currentPage,
    paginatedRows,

    selectedSkus,
    setSelectedSkus,
    allSelectedOnPage,
    someSelectedOnPage,
    pageItems,

    handleExportPdf,
    handleExportXls,
    handleExportCurrentCsv,
    handleExportCurrentPdf,
    handleExportCurrentXls,
    handleRefresh,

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
