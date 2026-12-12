import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Edit,
  Eye,
  Loader2,
  MoreHorizontal,
  Plus,
  RotateCcw,
  Search,
  Trash2,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import ProductsHeader from "@/components/ui/ProductHeader";
import StatExpenseCard from "@/components/ui/CardChange";
import ButtonComponent from "@/components/ui/ChangeButton";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import { appToast } from "@/components/ui/AppToast";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useCurrency } from "@/context/CurrencyContext";
import { getStoredUser, hasPermission } from "@/utils/permissions";
import FinancePageShell from "./FinancePageShell";

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const normalizeStatus = (value) => {
  if (value === true) return "Active";
  if (value === false) return "Inactive";
  return String(value || "-")
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
};

const statusClass = (value) => {
  const normalized = normalizeStatus(value).toLowerCase();
  if (["paid", "received", "approved", "completed", "active"].includes(normalized)) {
    return "bg-emerald-500 text-white";
  }
  if (["pending", "processing"].includes(normalized)) {
    return "bg-amber-400 text-white";
  }
  if (["inactive", "failed", "cancelled", "rejected"].includes(normalized)) {
    return "bg-red-500 text-white";
  }
  return "bg-slate-200 text-slate-700";
};

const getValue = (row, key) => key.split(".").reduce((obj, item) => obj?.[item], row);

const renderCell = (row, column, formatMoney) => {
  const value = getValue(row, column.key);
  if (column.type === "currency") return formatMoney(value);
  if (column.type === "date") return formatDate(value);
  if (column.type === "status") {
    return (
      <span className={`inline-flex min-w-20 items-center justify-center rounded-full px-3 py-1 text-xs font-medium ${statusClass(value)}`}>
        {normalizeStatus(value)}
      </span>
    );
  }
  if (column.render) return column.render(value, row);
  return value ?? "-";
};

const mapFieldValue = (row, field, formatMoney) => {
  const value = getValue(row, field.key);
  if (field.type === "currency") return formatMoney(value);
  if (field.type === "date") return formatDate(value);
  if (field.type === "status") return normalizeStatus(value);
  return value ?? "-";
};

const csvCell = (value) => {
  const raw = String(value ?? "");
  const safe = /^[=+\-@]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replaceAll('"', '""')}"`;
};

export default function FinanceTablePage({ config }) {
  const { formatMoney } = useCurrency();
  const readOnly = config.readOnly === true;
  // Only configurations with an explicit permissionScope opt in to granular guards.
  const allowed = action => !config.permissionScope || (hasPermission(`${config.permissionScope}.view`) && hasPermission(`${config.permissionScope}.${action}`));
  const canCreate = allowed("create");
  const canUpdate = allowed("update");
  const canDelete = allowed("delete");
  const canExport = allowed("export");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [categoryId, setCategoryId] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [options, setOptions] = useState({ expenseCategories: [], incomeCategories: [], bankAccounts: [], paymentMethods: [] });
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const searchTimer = useRef(null);

  const params = useMemo(() => {
    const query = {
      search,
      page,
      limit: rowsPerPage,
    };

    if (status !== "all") query.status = status;
    if (categoryId !== "all") query.categoryId = categoryId;
    if (paymentMethod !== "all") query.paymentMethod = paymentMethod;
    if (startDate) query.startDate = startDate.toISOString();
    if (endDate) query.endDate = endDate.toISOString();

    return query;
  }, [search, page, rowsPerPage, status, categoryId, paymentMethod, startDate, endDate]);

  const loadOptions = useCallback(async () => {
    if (!config.getOptions) return;
    try {
      const data = await config.getOptions();
      setOptions(data || {});
    } catch (error) {
      console.error("Failed to load finance options", error);
    }
  }, [config]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const data = await config.getList(params);
      setRows(data[config.dataKey] || data.items || []);
      setSummary(data.summary || {});
      setPagination(data.pagination || { page, limit: rowsPerPage, total: 0, totalPages: 1 });
    } catch (error) {
      console.error(`Failed to load ${config.title}`, error);
      setRows([]);
      appToast.error(error?.response?.data?.message || `Failed to load ${config.title}`);
    } finally {
      setLoading(false);
    }
  }, [config, page, params, rowsPerPage]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(loadData, 250);
    return () => clearTimeout(searchTimer.current);
  }, [loadData]);

  const totalPages = Math.max(1, pagination.totalPages || 1);
  const currentPage = Math.min(page, totalPages);
  const currentPageIds = rows.map((row) => row.id);
  const allSelectedOnPage = currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.includes(id));
  const someSelectedOnPage = currentPageIds.some((id) => selectedIds.includes(id)) && !allSelectedOnPage;

  const handleToggleAllOnPage = (checked) => {
    if (checked) {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...currentPageIds])));
    } else {
      const pageSet = new Set(currentPageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    }
  };

  const handleToggleRow = (id, checked) => {
    setSelectedIds((prev) => (checked ? Array.from(new Set([...prev, id])) : prev.filter((item) => item !== id)));
  };

  const handleSave = async (payload, mode) => {
    if (saving || !allowed(mode === "add" ? "create" : "update")) return;
    if (!config.createItem && mode === "add") return;
    if (!config.updateItem && mode === "edit") return;

    try {
      setSaving(true);
      if (mode === "add") {
        await config.createItem(payload);
        setAddOpen(false);
        appToast.success(`${config.singleTitle} created successfully`);
      } else {
        await config.updateItem(selectedItem.id, payload);
        setEditOpen(false);
        appToast.success(`${config.singleTitle} updated successfully`);
      }
      await loadData();
    } catch (error) {
      console.error("Save failed", error);
      appToast.error(error?.response?.data?.message || `Failed to save ${config.singleTitle}`);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!config.deleteItem || !allowed("delete")) return;
    if (!window.confirm(`Delete this ${config.singleTitle}?`)) return;

    try {
      setDeletingId(item.id);
      await config.deleteItem(item.id);
      appToast.success(`${config.singleTitle} deleted successfully`);
      await loadData();
    } catch (error) {
      console.error("Delete failed", error);
      appToast.error(error?.response?.data?.message || `Failed to delete ${config.singleTitle}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = async () => {
    if (!allowed("export") || exporting) return;
    const owner = getStoredUser();
    const ensureExport = () => {
      if (!config.permissionScope) return;
      const current = getStoredUser();
      if (!owner?.id || !owner?.companyId || current?.id !== owner.id || current?.companyId !== owner.companyId || !allowed("export")) throw new Error("Export authorization changed");
    };
    const exportParams = config.permissionScope ? { ...params, export: "1" } : params;
    try {
      ensureExport();
      setExporting(true);
      const firstPage = await config.getList({ ...exportParams, page: 1, limit: 100 });
      ensureExport();
      const rowsFrom = (data) => data?.[config.dataKey] || data?.items || [];
      const exportRows = [...rowsFrom(firstPage)];
      const exportPages = Math.max(1, Number(firstPage?.pagination?.totalPages || 1));

      for (let exportPage = 2; exportPage <= exportPages; exportPage += 1) {
        ensureExport();
        const nextPage = await config.getList({ ...exportParams, page: exportPage, limit: 100 });
        ensureExport();
        exportRows.push(...rowsFrom(nextPage));
      }

      if (!exportRows.length) {
        appToast.info("No records to export");
        return;
      }

      const csvRows = [
        config.columns.map((column) => column.label),
        ...exportRows.map((row) => config.columns.map((column) => mapFieldValue(row, column, formatMoney))),
      ];
      const csv = csvRows
        .map((row) => row.map(csvCell).join(","))
        .join("\n");
      ensureExport();
      const blob = new Blob([`\uFEFF${csv}`], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `${config.key}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      appToast.success(`${exportRows.length} records exported`);
    } catch (error) {
      console.error(`Failed to export ${config.title}`, error);
      appToast.error(error?.response?.data?.message || `Failed to export ${config.title}`);
    } finally {
      setExporting(false);
    }
  };

  const handleSync = async () => {
    if (!config.syncItem || !hasPermission("finance.accounting.sync") || (config.permissionScope && !hasPermission(`${config.permissionScope}.view`))) return;
    try {
      setSyncing(true);
      await config.syncItem();
      await loadData();
      appToast.success("Accounting postings synchronized");
    } catch (error) {
      console.error("Accounting synchronization failed", error);
      appToast.error(error?.response?.data?.message || "Failed to synchronize accounting postings");
    } finally {
      setSyncing(false);
    }
  };

  const pageItems = useMemo(() => {
    const items = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i += 1) items.push(i);
    } else {
      items.push(1);
      let start = Math.max(2, currentPage - 1);
      let end = Math.min(totalPages - 1, currentPage + 1);
      if (start > 2) items.push("ellipsis-start");
      for (let i = start; i <= end; i += 1) items.push(i);
      if (end < totalPages - 1) items.push("ellipsis-end");
      items.push(totalPages);
    }
    return items;
  }, [currentPage, totalPages]);

  const formFields = useMemo(() => {
    return (config.formFields || []).map((field) => {
      if (field.name === "categoryId" && config.categoryType === "expense") {
        return { ...field, options: (options.expenseCategories || []).map((item) => ({ label: item.name, value: item.id })) };
      }
      if (field.name === "categoryId" && config.categoryType === "income") {
        return { ...field, options: (options.incomeCategories || []).map((item) => ({ label: item.name, value: item.id })) };
      }
      if (["fromAccountId", "toAccountId"].includes(field.name)) {
        return { ...field, options: (options.bankAccounts || []).map((item) => ({ label: `${item.accountName} - ${item.bankName}`, value: item.id })) };
      }
      if (field.name === "paymentMethod") {
        return { ...field, options: (options.paymentMethods || []).map((item) => ({ label: normalizeStatus(item), value: item })) };
      }
      return field;
    });
  }, [config.formFields, options, config.categoryType]);

  const viewFields = config.viewFields || config.columns.map((column) => ({ key: column.key, label: column.label, type: column.type }));
  const tableColSpan = config.columns.length + (readOnly ? 0 : 2);

  return (
    <FinancePageShell contentClassName="flex min-h-0 flex-1 flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <ProductsHeader
          title={config.title}
          breadcrumbs={[{ label: "Dashboard" }, { label: config.title, active: true }]}
          className="sm:flex-1"
        />
        <ProductsDate startDate={startDate} endDate={endDate} onChange={setDateRange} />
      </div>

      {config.summaryCards && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
          {config.summaryCards(summary).map((card) => (
            <StatExpenseCard key={card.title} {...card} />
          ))}
        </div>
      )}

      <div className="flex min-h-[20rem] flex-1 flex-col overflow-hidden rounded-xl border bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex w-full shrink-0 flex-col gap-3 border-b p-3 lg:flex-row lg:items-center dark:border-slate-800">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={config.searchPlaceholder || "Search"}
              className="pl-8"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:ml-auto">
            {config.categoryType && (
              <Select value={categoryId} onValueChange={(value) => { setCategoryId(value); setPage(1); }}>
                <SelectTrigger className="w-42.5">
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {(config.categoryType === "expense" ? options.expenseCategories || [] : options.incomeCategories || []).map((item) => (
                    <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {config.showStatusFilter !== false && (
              <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
                <SelectTrigger className="w-42.5">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {(config.statusOptions || ["ACTIVE", "INACTIVE"]).map((item) => (
                    <SelectItem key={item.value || item} value={item.value || item}>{item.label || normalizeStatus(item)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}

            {config.showPaymentFilter && (
              <Select value={paymentMethod} onValueChange={(value) => { setPaymentMethod(value); setPage(1); }}>
                <SelectTrigger className="w-42.5">
                  <SelectValue placeholder="Payment" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Payment</SelectItem>
                  {(options.paymentMethods || []).map((item) => (
                    <SelectItem key={item} value={item}>{normalizeStatus(item)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>

          {config.syncItem && hasPermission("finance.accounting.sync") && (
            <ButtonComponent
              title="Sync Posting"
              className="gap-2 border border-slate-200 bg-white text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-white"
              icon={<RotateCcw size={16} className={syncing ? "animate-spin" : ""} />}
              onClick={handleSync}
              disabled={syncing}
              permission="finance.accounting.sync"
            />
          )}

          {canExport && <ButtonComponent
            permission={config.permissionScope ? `${config.permissionScope}.export` : undefined}
            title={exporting ? "Exporting" : "Export"}
            className="bg-green-600 text-white gap-2 hover:bg-orange-600"
            icon={exporting ? <Loader2 size={16} className="animate-spin" /> : <Download size={16} />}
            onClick={handleExport}
            disabled={exporting}
          />}

          {config.createItem && canCreate && (
            <ButtonComponent
              permission={config.permissionScope ? `${config.permissionScope}.create` : undefined}
              title={`Add ${config.singleTitle}`}
              className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
              icon={<Plus size={16} />}
              onClick={() => {
                setSelectedItem(null);
                setAddOpen(true);
              }}
            />
          )}
        </div>

        <div className="min-h-[12rem] flex-1 overflow-auto [&_[data-slot=table-container]]:overflow-visible">
          <Table>
            <TableHeader className="sticky top-0 z-10 bg-slate-200 dark:bg-slate-800">
              <TableRow className="bg-slate-200 dark:bg-slate-800">
                {!readOnly && (
                  <TableHead className="w-10">
                    <Checkbox
                      aria-label="Select all"
                      checked={allSelectedOnPage ? true : someSelectedOnPage ? "indeterminate" : false}
                      onCheckedChange={handleToggleAllOnPage}
                    />
                  </TableHead>
                )}
                {config.columns.map((column) => (
                  <TableHead key={column.key} className={column.align === "right" ? "text-right" : ""}>{column.label}</TableHead>
                ))}
                {!readOnly && <TableHead>Action</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={tableColSpan} className="h-32 text-center">
                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading {config.title.toLowerCase()}...
                    </div>
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={tableColSpan} className="h-32 text-center text-muted-foreground">
                    No records found
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    {!readOnly && (
                      <TableCell>
                        <Checkbox
                          aria-label={`Select ${row.id}`}
                          checked={selectedIds.includes(row.id)}
                          onCheckedChange={(checked) => handleToggleRow(row.id, checked)}
                        />
                      </TableCell>
                    )}
                    {config.columns.map((column) => (
                      <TableCell key={column.key} className={column.align === "right" ? "text-right" : ""}>
                        {renderCell(row, column, formatMoney)}
                      </TableCell>
                    ))}
                    {!readOnly && <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8">
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem
                            className="gap-2"
                            onClick={() => {
                              setSelectedItem(row);
                              setViewOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4" /> View
                          </DropdownMenuItem>
                          {config.updateItem && canUpdate && (!config.canEdit || config.canEdit(row)) && (
                            <DropdownMenuItem
                              className="gap-2"
                              onClick={() => {
                                setSelectedItem(row);
                                setEditOpen(true);
                              }}
                            >
                              <Edit className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                          )}
                          {config.deleteItem && canDelete && (!config.canDelete || config.canDelete(row)) && (
                            <DropdownMenuItem
                              className="gap-2 text-destructive"
                              onClick={() => handleDelete(row)}
                              disabled={deletingId === row.id}
                            >
                              <Trash2 className="h-4 w-4" /> {deletingId === row.id ? "Deleting..." : "Delete"}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t px-3 py-3 dark:border-slate-800">
          <div className="flex items-center text-sm text-muted-foreground">
            <span>Row per page:</span>
            <Select
              value={String(rowsPerPage)}
              onValueChange={(value) => {
                setRowsPerPage(Number(value));
                setPage(1);
              }}
            >
              <SelectTrigger className="ml-2 inline-flex h-8 w-[72px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="25">25</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1">
            <Button variant="ghost" size="sm" disabled={currentPage === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>
              Prev
            </Button>
            {pageItems.map((item, index) =>
              typeof item === "number" ? (
                <Button
                  key={index}
                  className={item === currentPage ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"}
                  size="sm"
                  onClick={() => setPage(item)}
                >
                  {item}
                </Button>
              ) : (
                <Button key={index} variant="ghost" size="sm" disabled>…</Button>
              )
            )}
            <Button variant="ghost" size="sm" disabled={currentPage === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>
              Next
            </Button>
          </div>
        </div>
      </div>

      <DynamicViewModal
        open={viewOpen}
        onOpenChange={setViewOpen}
        title={`${config.singleTitle} details`}
        description={`Quick view of the selected ${config.singleTitle.toLowerCase()}.`}
        data={selectedItem ? { ...selectedItem, ...Object.fromEntries(viewFields.map((field) => [field.key, mapFieldValue(selectedItem, field, formatMoney)])) } : null}
        fields={viewFields.map((field) => ({ key: field.key, label: field.label }))}
      />

      {config.createItem && canCreate && (
        <DynamicFormModal
          open={addOpen && canCreate}
          onOpenChange={setAddOpen}
          title={`Add ${config.singleTitle}`}
          description={`Create a new ${config.singleTitle.toLowerCase()} record.`}
          fields={formFields}
          initialData={config.initialData || {}}
          onSubmit={(payload) => handleSave(payload, "add")}
        />
      )}

      {config.updateItem && canUpdate && (
        <DynamicFormModal
          open={editOpen && canUpdate}
          onOpenChange={setEditOpen}
          title={`Edit ${config.singleTitle}`}
          description={`Update the selected ${config.singleTitle.toLowerCase()} record.`}
          fields={formFields}
          initialData={selectedItem || {}}
          onSubmit={(payload) => handleSave(payload, "edit")}
        />
      )}

    </FinancePageShell>
  );
}
