import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import * as XLSX from "xlsx";
import {
  createPurchaseReturn,
  deletePurchaseReturn,
  getPurchaseOptions,
  getPurchaseReturns,
  updatePurchaseReturn,
} from "@/services/purchaseService";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";

  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
};

const dateInputValue = (value) => {
  if (!value || value === "-") return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const toApiDate = (value) => {
  if (!value) return undefined;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString().slice(0, 10);
};

const toTitle = (value = "") =>
  String(value)
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");

const mapReturnRow = (item = {}) => {
  const raw = item.raw || item;
  const supplier =
    typeof item.supplier === "string"
      ? item.supplier
      : item.supplier?.name || raw.supplier?.name || "-";
  const product =
    typeof item.product === "string"
      ? item.product
      : item.product?.name || raw.product?.name || "-";

  return {
    id: item.id || item.returnID,
    returnID: item.returnID || item.id,
    returnCode: item.returnCode || item.returnNo || raw.returnNo || "-",
    purchaseOrderCode:
      item.purchaseOrderCode ||
      item.purchaseOrderNo ||
      raw.purchaseOrderNo ||
      "-",
    supplierId: item.supplierId || raw.supplierId || "",
    supplier,
    productId: item.productId || raw.productId || "",
    returnDate: formatDate(item.returnDate || raw.returnDate),
    returnDateRaw: dateInputValue(item.returnDate || raw.returnDate),
    product,
    qtyReturned: Number(
      item.qtyReturned ?? item.quantity ?? raw.quantity ?? 0
    ),
    refundAmount: Number(
      item.refundAmount ?? raw.refundAmount ?? 0
    ),
    reason: item.reason || raw.reason || "-",
    status: toTitle(item.status || raw.status || "PENDING"),
    raw,
  };
};

const toApiPayload = (data = {}) => ({
  returnNo: String(data.returnCode || "").trim() || undefined,
  purchaseOrderNo:
    String(data.purchaseOrderCode || "").trim() || undefined,
  supplierId: String(data.supplierId || "").trim() || undefined,
  productId: String(data.productId || "").trim() || undefined,
  returnDate:
    data.returnDateRaw || dateInputValue(data.returnDate) || undefined,
  quantity: Number(data.qtyReturned || 0),
  refundAmount: Number(data.refundAmount || 0),
  reason: String(data.reason || "").trim() || undefined,
  status: String(data.status || "PENDING")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_"),
});

const makePageList = (currentPage, totalPages) => {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = [1];
  const start = Math.max(2, currentPage - 1);
  const end = Math.min(totalPages - 1, currentPage + 1);

  if (start > 2) pages.push("ellipsis-start");
  for (let value = start; value <= end; value += 1) {
    pages.push(value);
  }
  if (end < totalPages - 1) pages.push("ellipsis-end");

  pages.push(totalPages);
  return pages;
};

export default function usePurchasesReturn() {
  const { formatMoney } = useCurrency();

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [reasons, setReason] = useState("all");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedReturn, setSelectedReturn] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [dateRange, setDateRange] = useState([null, null]);
  const [deletingId, setDeletingId] = useState(null);
  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState({
    suppliers: [],
    products: [],
    purchaseOrders: [],
  });
  const [summary, setSummary] = useState({
    totalReturns: 0,
    totalItemsReturned: 0,
    pendingReturns: 0,
    completedReturns: 0,
    totalRefund: 0,
  });
  const [isInventoryReportVisible, setInventoryReportVisible] =
    useState(true);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [selectedIds, setSelectedIds] = useState([]);

  const requestSequence = useRef(0);
  const [startDate, endDate] = dateRange;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 350);

    return () => window.clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    let active = true;

    const loadOptions = async () => {
      try {
        const data = await getPurchaseOptions();
        if (!active) return;

        setOptions({
          suppliers: Array.isArray(data?.suppliers)
            ? data.suppliers
            : [],
          products: Array.isArray(data?.products)
            ? data.products
            : [],
          purchaseOrders: Array.isArray(data?.purchaseOrders)
            ? data.purchaseOrders
            : [],
        });
      } catch (error) {
        console.error("Failed to load purchase return options", error);
        if (active) {
          appToast.error(
            error?.response?.data?.message ||
              "Failed to load purchase return options."
          );
        }
      }
    };

    loadOptions();

    return () => {
      active = false;
    };
  }, []);

  const loadReturns = useCallback(async () => {
    const requestId = ++requestSequence.current;

    try {
      setLoading(true);

      const data = await getPurchaseReturns({
        search: debouncedSearch || undefined,
        page,
        limit: rowsPerPage,
        supplierId: category !== "all" ? category : undefined,
        status: status !== "all" ? status : undefined,
        reason: reasons !== "all" ? reasons : undefined,
        startDate: toApiDate(startDate),
        endDate: toApiDate(endDate),
      });

      if (requestId !== requestSequence.current) return;

      const nextRows = (data?.rows || data?.returns || []).map(
        mapReturnRow
      );

      setRows(nextRows);
      setSummary((previous) => ({
        ...previous,
        ...(data?.summary || {}),
      }));
      setPagination({
        total: Number(data?.pagination?.total || 0),
        page: Number(data?.pagination?.page || page),
        limit: Number(data?.pagination?.limit || rowsPerPage),
        totalPages: Math.max(
          1,
          Number(data?.pagination?.totalPages || 1)
        ),
      });
      setSelectedIds((previous) =>
        previous.filter((id) =>
          nextRows.some((row) => row.returnID === id)
        )
      );
    } catch (error) {
      if (requestId !== requestSequence.current) return;

      console.error("Failed to load purchase returns", error);
      setRows([]);
      appToast.error(
        error?.response?.data?.message ||
          "Failed to load purchase returns."
      );
    } finally {
      if (requestId === requestSequence.current) {
        setLoading(false);
      }
    }
  }, [
    category,
    debouncedSearch,
    endDate,
    page,
    reasons,
    rowsPerPage,
    startDate,
    status,
  ]);

  useEffect(() => {
    loadReturns();
  }, [loadReturns]);

  const validateReturn = (data = {}) => {
    const quantity = Number(data.qtyReturned || 0);
    const refundAmount = Number(data.refundAmount || 0);
    const purchaseOrderNo = String(
      data.purchaseOrderCode || ""
    ).trim();

    if (!purchaseOrderNo) {
      appToast.error("Purchase order is required");
      return false;
    }

    if (!data.supplierId) {
      appToast.error("Supplier is required");
      return false;
    }

    if (!data.productId) {
      appToast.error("Product is required");
      return false;
    }

    if (!data.returnDateRaw) {
      appToast.error("Return date is required");
      return false;
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      appToast.error("Returned quantity must be a positive whole number");
      return false;
    }

    if (!Number.isFinite(refundAmount) || refundAmount < 0) {
      appToast.error("Refund amount cannot be negative");
      return false;
    }

    const selectedOrder = options.purchaseOrders.find(
      (order) => order.orderNo === purchaseOrderNo
    );

    if (
      selectedOrder?.supplierId &&
      selectedOrder.supplierId !== data.supplierId
    ) {
      appToast.error(
        "Selected supplier does not match the purchase order"
      );
      return false;
    }

    if (
      selectedOrder?.orderDate &&
      new Date(data.returnDateRaw) <
        new Date(selectedOrder.orderDate)
    ) {
      appToast.error(
        "Return date cannot be before the purchase order date"
      );
      return false;
    }

    return true;
  };

  const handleEditSave = async (updated) => {
    if (
      saving ||
      !selectedReturn?.id ||
      !validateReturn(updated)
    ) {
      return;
    }

    try {
      setSaving(true);
      await updatePurchaseReturn(
        selectedReturn.id,
        toApiPayload(updated)
      );
      setEditOpen(false);
      setSelectedReturn(null);
      await loadReturns();
      appToast.success("Purchase return updated successfully");
    } catch (error) {
      console.error("Update purchase return failed", error);
      appToast.error(
        error?.response?.data?.message ||
          "Failed to update purchase return."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddSave = async (data) => {
    if (saving || !validateReturn(data)) return;

    try {
      setSaving(true);
      await createPurchaseReturn(toApiPayload(data));
      setAddOpen(false);

      if (page === 1) {
        await loadReturns();
      } else {
        setPage(1);
      }

      appToast.success("Purchase return created successfully");
    } catch (error) {
      console.error("Create purchase return failed", error);
      appToast.error(
        error?.response?.data?.message ||
          "Failed to create purchase return."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (rowId, labelForConfirm = "") => {
    const ok = window.confirm(
      labelForConfirm
        ? `Are you sure you want to delete "${labelForConfirm}"?`
        : "Are you sure you want to delete this item?"
    );
    if (!ok) return;

    try {
      setDeletingId(rowId);
      await deletePurchaseReturn(rowId);

      if (rows.length === 1 && page > 1) {
        setPage((previous) => Math.max(1, previous - 1));
      } else {
        await loadReturns();
      }

      appToast.success("Purchase return deleted successfully");
    } catch (error) {
      console.error("Delete purchase return failed", error);
      appToast.error(
        error?.response?.data?.message ||
          "Failed to delete purchase return."
      );
    } finally {
      setDeletingId(null);
    }
  };

  const filtered = rows;
  const paginatedRows = rows;
  const totalReturns = Number(
    summary.totalReturns ?? pagination.total
  );
  const totalItemsReturned = Number(
    summary.totalItemsReturned ?? 0
  );
  const pendingReturns = Number(summary.pendingReturns ?? 0);
  const completedReturns = Number(summary.completedReturns ?? 0);
  const totalRefund = Number(summary.totalRefund ?? 0);
  const totalPages = Math.max(1, pagination.totalPages);
  const currentPage = Math.min(page, totalPages);

  const pageItems = useMemo(
    () => makePageList(currentPage, totalPages),
    [currentPage, totalPages]
  );

  const currentPageIds = paginatedRows.map(
    (row) => row.returnID
  );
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
    setSelectedIds((previous) =>
      checked
        ? Array.from(new Set([...previous, id]))
        : previous.filter((item) => item !== id)
    );
  };

  const exportRows = useMemo(
    () =>
      paginatedRows.map((item) => ({
        "Return ID": item.returnCode,
        "Purchase Order": item.purchaseOrderCode,
        Supplier: item.supplier,
        "Return Date": item.returnDate,
        Product: item.product,
        "Qty Returned": item.qtyReturned,
        "Refund Amount": item.refundAmount,
        Reason: item.reason,
        Status: item.status,
      })),
    [paginatedRows]
  );

  const ensureRowsForExport = () => {
    if (!exportRows.length) {
      appToast.error("No purchase returns available to export");
      return false;
    }

    return true;
  };

  const handleExportCurrentCsv = () => {
    if (!ensureRowsForExport()) return;

    const worksheet = XLSX.utils.json_to_sheet(
      exportRows.map((row) => ({
        ...row,
        "Refund Amount": formatMoney(row["Refund Amount"]),
      }))
    );
    const csv = XLSX.utils.sheet_to_csv(worksheet);
    const blob = new Blob([csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.setAttribute(
      "download",
      `purchase_return_page_${currentPage}.csv`
    );
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleExportCurrentPdf = () => {
    if (!ensureRowsForExport()) return;

    const doc = new jsPDF();

    autoTable(doc, {
      head: [[
        "Return ID",
        "Purchase Order",
        "Supplier",
        "Return Date",
        "Product",
        "Qty Returned",
        "Refund Amount",
        "Reason",
        "Status",
      ]],
      body: exportRows.map((item) => [
        item["Return ID"],
        item["Purchase Order"],
        item.Supplier,
        item["Return Date"],
        item.Product,
        item["Qty Returned"],
        formatMoney(item["Refund Amount"]),
        item.Reason,
        item.Status,
      ]),
      startY: 20,
      styles: { fontSize: 7 },
    });

    doc.text(
      `Purchase Return Export - Page ${currentPage}`,
      14,
      15
    );
    doc.save(`purchase_return_page_${currentPage}.pdf`);
  };

  const handleExportCurrentXls = () => {
    if (!ensureRowsForExport()) return;

    const worksheet = XLSX.utils.json_to_sheet(
      exportRows.map((row) => ({
        ...row,
        "Refund Amount": formatMoney(row["Refund Amount"]),
      }))
    );
    const workbook = XLSX.utils.book_new();

    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      "Purchase Return"
    );
    XLSX.writeFile(
      workbook,
      `purchase_return_page_${currentPage}.xlsx`
    );
  };

  return {
    search,
    setSearch,
    category,
    setCategory,
    reasons,
    setReason,
    status,
    setStatus,
    loading,
    saving,
    selectedReturn,
    setSelectedReturn,
    viewOpen,
    setViewOpen,
    editOpen,
    setEditOpen,
    addOpen,
    setAddOpen,
    dateRange,
    setDateRange,
    deletingId,
    rows,
    options,
    filtered,
    totalReturns,
    totalItemsReturned,
    pendingReturns,
    completedReturns,
    totalRefund,
    isInventoryReportVisible,
    setInventoryReportVisible,
    rowsPerPage,
    setRowsPerPage,
    currentPage,
    totalPages,
    pageItems,
    paginatedRows,
    selectedIds,
    allSelectedOnPage,
    someSelectedOnPage,
    handleToggleAllOnPage,
    handleToggleRow,
    handleEditSave,
    handleAddSave,
    handleDelete,
    handleExportCurrentCsv,
    handleExportCurrentPdf,
    handleExportCurrentXls,
    setPage,
  };
}
