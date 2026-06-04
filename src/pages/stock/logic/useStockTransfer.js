import { useEffect, useMemo, useRef, useState } from "react";

import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";

import {
  getStockTransfers,
  createStockTransfer,
  updateStockTransfer,
  deleteStockTransfer,
} from "@/services/stockService";

import { appToast } from "@/components/ui/AppToast";

export const STOCK_TRANSFER_VIEW_FIELDS = [
  { key: "warehouse", label: "From Warehouse" },
  { key: "toWareHouse", label: "To Warehouse" },
  { key: "locationQty", label: "No of Products" },
  { key: "qtyAlert", label: "Quantity Transfer" },
  { key: "refNumber", label: "Reference Number" },
  { key: "manufacturedDate", label: "Date" },
];

export const STOCK_TRANSFER_FORM_FIELDS = [
  {
    name: "productId",
    label: "Product ID",
    type: "text",
    required: true,
  },
  {
    name: "toWarehouseId",
    label: "To Warehouse ID",
    type: "text",
    required: true,
  },
  {
    name: "quantity",
    label: "Quantity Transfer",
    type: "number",
    required: true,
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

const mapTransferRow = (item) => ({
  id: item.id,
  sku: item.sku || item.id,
  productId: item.id,
  warehouseId: item.warehouseId || "",
  warehouse: item.warehouse?.name || "-",
  toWareHouse: item.warehouse?.name || "-",
  locationQty: 1,
  qtyAlert: item.quantity ?? 0,
  refNumber: item.itemCode || item.sku || item.id,
  manufacturedDate: formatDate(item.updatedAt || item.createdAt),
  raw: item,
});

export function useStockTransfer() {
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(false);

  const fileInputRef = useRef(null);

  const [rows, setRows] = useState([]);

  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);

  const [selectedIds, setSelectedIds] = useState([]);

  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [deletingId, setDeletingId] = useState(null);

  const viewFields = STOCK_TRANSFER_VIEW_FIELDS;
  const transferFormFields = STOCK_TRANSFER_FORM_FIELDS;

  const loadTransfers = async () => {
    try {
      setLoading(true);

      const data = await getStockTransfers({
        search,
        page: 1,
        limit: 500,
      });

      setRows((data.transfers || []).map(mapTransferRow));
    } catch (error) {
      console.error("Failed to load stock transfers", error);
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load stock transfers");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadTransfers();
    }, 300);

    return () => clearTimeout(timer);
  }, [search]);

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

      const transfer = await updateStockTransfer(selectedItem.id, {
        quantity: updated.quantity ?? updated.qtyAlert,
        warehouseId: updated.toWarehouseId || updated.warehouseId,
      });

      const mapped = mapTransferRow(transfer);

      setRows((prev) =>
        prev.map((item) => (item.id === selectedItem.id ? mapped : item))
      );

      appToast.info("Stock transfer updated successfully");
      setEditOpen(false);
    } catch (error) {
      console.error("Failed to update stock transfer", error);
      appToast.error(error?.response?.data?.message || "Failed to update stock transfer");
    }
  };

  const handleAddSave = async (data) => {
    try {
      const transfer = await createStockTransfer({
        productId: data.productId,
        toWarehouseId: data.toWarehouseId,
        quantity: data.quantity,
      });

      setRows((prev) => [mapTransferRow(transfer), ...prev]);
      appToast.success("Stock transfer created successfully");
      setAddOpen(false);
    } catch (error) {
      console.error("Failed to create stock transfer", error);
      appToast.error(error?.response?.data?.message || "Failed to create stock transfer");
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
      await deleteStockTransfer(id);
      setRows((prev) => prev.filter((item) => item.id !== id));
      appToast.error("Stock transfer deleted successfully");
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

    const tableColumn = [
      "From Warehouse",
      "To Warehouse",
      "No of Products",
      "Quantity Transfer",
      "Reference Number",
      "Date",
    ];

    const tableRows = filtered.map((item) => [
      item.warehouse,
      item.toWareHouse,
      item.locationQty,
      item.qtyAlert,
      item.refNumber,
      item.manufacturedDate,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 20,
    });

    doc.text(`Stock Transfer Export (${filtered.length} items)`, 14, 15);
    doc.save("stock_transfer.pdf");
  };

  const handleExportXls = () => {
    const data = filtered.map((item) => ({
      FromWarehouse: item.warehouse,
      ToWarehouse: item.toWareHouse,
      NoOfProducts: item.locationQty,
      QuantityTransfer: item.qtyAlert,
      ReferenceNumber: item.refNumber,
      Date: item.manufacturedDate,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "StockTransfer");

    XLSX.writeFile(workbook, "stock_transfer.xlsx");
  };

  const handleExportCurrentCsv = () => {
    const data = paginatedRows.map((item) => ({
      FromWarehouse: item.warehouse,
      ToWarehouse: item.toWareHouse,
      NoOfProducts: item.locationQty,
      QuantityTransfer: item.qtyAlert,
      ReferenceNumber: item.refNumber,
      Date: item.manufacturedDate,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const csv = XLSX.utils.sheet_to_csv(worksheet);

    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `stock_transfer_page_${currentPage}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = () => {
    const doc = new jsPDF();

    const tableColumn = [
      "From Warehouse",
      "To Warehouse",
      "No of Products",
      "Quantity Transfer",
      "Reference Number",
      "Date",
    ];

    const tableRows = paginatedRows.map((item) => [
      item.warehouse,
      item.toWareHouse,
      item.locationQty,
      item.qtyAlert,
      item.refNumber,
      item.manufacturedDate,
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 20,
    });

    doc.text(
      `Stock Transfer - Page ${currentPage} (${paginatedRows.length} items)`,
      14,
      15
    );
    doc.save(`stock_transfer_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = () => {
    const data = paginatedRows.map((item) => ({
      FromWarehouse: item.warehouse,
      ToWarehouse: item.toWareHouse,
      NoOfProducts: item.locationQty,
      QuantityTransfer: item.qtyAlert,
      ReferenceNumber: item.refNumber,
      Date: item.manufacturedDate,
    }));

    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "StockTransfer_Page");

    XLSX.writeFile(workbook, `stock_transfer_page_${currentPage}.xlsx`);
  };

  const handleRefresh = () => {
    setSearch("");
    setPage(1);
    loadTransfers();
  };

  const handleAddClick = () => {
    setSelectedItem(null);
    setAddOpen(true);
  };

  const handleImportClick = () => {
    if (fileInputRef.current) fileInputRef.current.click();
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

    console.log("Files selected for stock transfer import:", files);
    appToast.info("File selected successfully");
    e.target.value = "";
  };

  return {
    search,
    setSearch,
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
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,
    addOpen,
    setAddOpen,

    viewFields,
    transferFormFields,
    handleEditSave,
    handleAddSave,

    handleExportPdf,
    handleExportXls,
    handleExportCurrentCsv,
    handleExportCurrentPdf,
    handleExportCurrentXls,
    handleRefresh,

    fileInputRef,
    handleImportClick,
    handleFileChange,
    handleAddClick,
    handleDelete,
    deletingId,
  };
}