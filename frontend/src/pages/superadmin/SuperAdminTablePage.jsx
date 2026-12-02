import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Edit,
  Eye,
  Filter,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";

import DynamicFormModal from "@/components/common/DynamicFormModal";
import DynamicViewModal from "@/components/common/DynamicViewModal";
import { appToast } from "@/components/ui/AppToast";
import ButtonComponent from "@/components/ui/ChangeButton";
import Footer from "@/components/ui/Footer";
import ProductsDate from "@/components/ui/ProductsDate";
import ProductHeader from "@/components/ui/ProductHeader";
import StatExpenseCard from "@/components/ui/CardChange";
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
import {
  exportSuperAdminRows,
  fetchAllSuperAdminRows,
} from "@/utils/superAdminExport";

import { formatDate, normalizeStatus, renderCell } from "./superAdminConfigs";

const toDateParam = (date) => {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return undefined;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const normalizeFormValue = (value, field) => {
  if (field?.type === "select" && typeof value === "boolean") return String(value);
  if (field?.type === "date" && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  }
  return value ?? "";
};

const mapInitialData = (item, fields = []) => {
  if (!item) return {};
  return fields.reduce((accumulator, field) => {
    accumulator[field.name] = normalizeFormValue(item[field.name], field);
    return accumulator;
  }, {});
};

const preparePayload = (payload, fields = []) => {
  const fieldMap = new Map(fields.map((field) => [field.name, field]));
  return Object.entries(payload || {}).reduce((accumulator, [key, value]) => {
    const field = fieldMap.get(key);
    if (field?.type === "number") {
      accumulator[key] = Number(value || 0);
      return accumulator;
    }
    accumulator[key] = value === "" ? null : value;
    return accumulator;
  }, {});
};

const createFilterState = (filters = []) => filters.reduce((result, filter) => {
  result[filter.key] = "all";
  return result;
}, {});

export default function SuperAdminTablePage({ config }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [filterValues, setFilterValues] = useState(() => createFilterState(config.filters));
  const [filterOptions, setFilterOptions] = useState({});
  const [referenceOptions, setReferenceOptions] = useState({});
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedRows, setSelectedRows] = useState({});
  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const requestSequence = useRef(0);

  useEffect(() => {
    setFilterValues(createFilterState(config.filters));
    setReferenceOptions({});
    setSelectedRows({});
    setPage(1);
  }, [config.key, config.filters]);

  const params = useMemo(() => {
    const query = { page, limit: rowsPerPage };
    if (search.trim()) query.search = search.trim();
    if (status !== "all") query.status = status;
    if (startDate) query.startDate = toDateParam(startDate);
    if (endDate) query.endDate = toDateParam(endDate);
    Object.entries(filterValues).forEach(([key, value]) => {
      if (value && value !== "all") query[key] = value;
    });
    return query;
  }, [page, rowsPerPage, search, status, startDate, endDate, filterValues]);

  const loadData = useCallback(async (overrides = {}) => {
    const requestId = ++requestSequence.current;
    try {
      setLoading(true);
      const data = await config.getList({ ...params, ...overrides });
      if (requestId !== requestSequence.current) return;

      const nextPagination = data?.pagination || { page, limit: rowsPerPage, total: 0, totalPages: 1 };
      const nextTotalPages = Math.max(1, Number(nextPagination.totalPages || 1));
      if (page > nextTotalPages) {
        setPage(nextTotalPages);
        return;
      }

      setRows(data?.[config.dataKey] || data?.items || []);
      setSummary(data?.summary || {});
      setPagination(nextPagination);
      setFilterOptions(data?.filterOptions || {});
      setReferenceOptions(data?.referenceOptions || {});
    } catch (error) {
      if (requestId !== requestSequence.current) return;
      console.error(`Failed to load ${config.title}`, error);
      setRows([]);
      appToast.error(error?.response?.data?.message || `Failed to load ${config.title}`);
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [config, params, page, rowsPerPage]);

  useEffect(() => {
    const timer = window.setTimeout(() => loadData(), 300);
    return () => {
      window.clearTimeout(timer);
      requestSequence.current += 1;
    };
  }, [loadData]);

  useEffect(() => {
    setSelectedRows({});
  }, [search, status, filterValues, startDate, endDate]);

  const totalPages = Math.max(1, Number(pagination.totalPages || 1));
  const currentPage = Math.min(page, totalPages);
  const selectedIds = Object.keys(selectedRows);
  const currentPageIds = rows.map((row) => row.id);
  const allSelectedOnPage = currentPageIds.length > 0 && currentPageIds.every((id) => Boolean(selectedRows[id]));
  const someSelectedOnPage = currentPageIds.some((id) => Boolean(selectedRows[id])) && !allSelectedOnPage;

  const pageItems = useMemo(() => {
    const items = [];
    if (totalPages <= 7) {
      for (let index = 1; index <= totalPages; index += 1) items.push(index);
    } else {
      items.push(1);
      const start = Math.max(2, currentPage - 1);
      const end = Math.min(totalPages - 1, currentPage + 1);
      if (start > 2) items.push("ellipsis-start");
      for (let index = start; index <= end; index += 1) items.push(index);
      if (end < totalPages - 1) items.push("ellipsis-end");
      items.push(totalPages);
    }
    return items;
  }, [currentPage, totalPages]);

  const handleToggleAllOnPage = (checked) => {
    setSelectedRows((previous) => {
      const next = { ...previous };
      rows.forEach((row) => {
        if (checked) next[row.id] = row;
        else delete next[row.id];
      });
      return next;
    });
  };

  const handleToggleRow = (row, checked) => {
    setSelectedRows((previous) => {
      const next = { ...previous };
      if (checked) next[row.id] = row;
      else delete next[row.id];
      return next;
    });
  };

  const resolvedFormFields = useMemo(
    () => (config.getFormFields ? config.getFormFields(referenceOptions) : config.formFields || []),
    [config, referenceOptions]
  );

  const handleSave = async (payload, mode) => {
    const requestPayload = preparePayload(payload, resolvedFormFields);
    try {
      if (mode === "add") {
        await config.createItem(requestPayload);
        setAddOpen(false);
        appToast.success(`${config.singleTitle} created successfully`);
      } else {
        await config.updateItem(selectedItem.id, requestPayload);
        setEditOpen(false);
        appToast.success(`${config.singleTitle} updated successfully`);
      }
      await loadData();
    } catch (error) {
      console.error("Super admin save failed", error);
      appToast.error(error?.response?.data?.message || `Failed to save ${config.singleTitle}`);
    }
  };

  const handleDelete = async (item) => {
    if (!config.deleteItem || !window.confirm(`Delete this ${config.singleTitle}?`)) return;

    try {
      setDeletingId(item.id);
      await config.deleteItem(item.id);
      setSelectedRows((previous) => {
        const next = { ...previous };
        delete next[item.id];
        return next;
      });
      appToast.success(`${config.singleTitle} deleted successfully`);
      await loadData();
    } catch (error) {
      console.error("Super admin delete failed", error);
      appToast.error(error?.response?.data?.message || `Failed to delete ${config.singleTitle}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = async (type) => {
    try {
      setExporting(true);
      const exportRows = selectedIds.length
        ? Object.values(selectedRows)
        : await fetchAllSuperAdminRows({
          getList: config.getList,
          params: { ...params, page: undefined, limit: undefined },
          dataKey: config.dataKey,
        });

      if (!exportRows.length) {
        appToast.warning("No rows available for export");
        return;
      }

      await exportSuperAdminRows({
        rows: exportRows,
        columns: config.exportColumns || config.columns,
        fileName: config.key,
        title: config.title,
        type,
      });
      appToast.success(`${selectedIds.length ? "Selected" : "Filtered"} ${config.title.toLowerCase()} exported`);
    } catch (error) {
      console.error(`${config.title} export failed`, error);
      appToast.error(error?.message || `Failed to export ${config.title}`);
    } finally {
      setExporting(false);
    }
  };

  const resetFilters = () => {
    setSearch("");
    setStatus("all");
    setFilterValues(createFilterState(config.filters));
    setDateRange([null, null]);
    setPage(1);
  };

  const hasAdvancedFilters = Boolean((config.filters || []).length);
  const hasFilters = Boolean(
    search.trim()
    || status !== "all"
    || startDate
    || endDate
    || Object.values(filterValues).some((value) => value && value !== "all")
  );

  const viewFields = config.columns.map((column) => ({
    key: column.key,
    label: column.label,
    render: (value, row) => {
      if (column.type === "date") return formatDate(value);
      if (column.type === "status") return normalizeStatus(value);
      if (column.type === "currency") return renderCell(row, column);
      return value ?? "-";
    },
  }));

  return (
    <div className="space-y-4">
      <ProductsDate
        startDate={startDate}
        endDate={endDate}
        onChange={(dates) => {
          setDateRange(dates);
          setPage(1);
        }}
        placeholder={config.datePlaceholder || "Filter by date"}
      />

      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-[240px] flex-1">
          <ProductHeader
            title={config.title}
            breadcrumbs={[
              { label: "Dashboard" },
              { label: "Super Admin" },
              { label: config.breadcrumb || config.title, active: true },
            ]}
          />
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-2">
          <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" onClick={() => loadData()} disabled={loading}>
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
            Refresh
          </Button>
          {config.createItem && (
            <ButtonComponent
              title={`Add ${config.singleTitle}`}
              className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
              icon={<Plus size={16} />}
              onClick={() => {
                if (config.requiresReferenceOptions && (!referenceOptions.companies?.length || !referenceOptions.packages?.length)) {
                  appToast.error("Create at least one company and package before adding a purchase transaction");
                  return;
                }
                setSelectedItem(null);
                setAddOpen(true);
              }}
              disabled={loading || (config.requiresReferenceOptions && (!referenceOptions.companies?.length || !referenceOptions.packages?.length))}
            />
          )}
        </div>
      </div>

      {config.description && <p className="text-sm text-slate-500">{config.description}</p>}

      {config.summaryCards && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
          {config.summaryCards(summary).map((card) => <StatExpenseCard key={card.title} {...card} />)}
        </div>
      )}

      <div className="rounded-md border bg-white shadow-sm dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-3 p-3">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={config.searchPlaceholder || "Search"}
              className="pl-8 dark:bg-slate-950"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
          </div>

          {config.statusOptions && (
            <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
              <SelectTrigger className="w-42.5 dark:bg-slate-950"><SelectValue placeholder="Status" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {config.statusOptions.map((item) => (
                  <SelectItem key={item.value || item} value={item.value || item}>{item.label || item}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          {hasAdvancedFilters && (
            <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-950" onClick={() => setShowFilters((previous) => !previous)}>
              <Filter className="h-4 w-4" /> Filters
            </Button>
          )}

          <div className="ml-auto flex items-center gap-2">
            {hasFilters && (
              <Button size="sm" variant="ghost" className="gap-2" onClick={resetFilters}>
                <X className="h-4 w-4" /> Clear
              </Button>
            )}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-950" disabled={exporting}>
                  {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  {selectedIds.length ? `Export (${selectedIds.length})` : "Export"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-40">
                <DropdownMenuItem onClick={() => handleExport("csv")}>CSV</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("excel")}>Excel</DropdownMenuItem>
                <DropdownMenuItem onClick={() => handleExport("pdf")}>PDF</DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>

        {showFilters && hasAdvancedFilters && (
          <div className="flex flex-wrap items-end gap-3 border-t border-dashed p-3">
            {config.filters.map((filter) => {
              const options = filter.options || filterOptions[filter.optionsKey || filter.key] || [];
              return (
                <div key={filter.key} className="min-w-44">
                  <label className="mb-1 block text-xs text-muted-foreground">{filter.label}</label>
                  <Select
                    value={filterValues[filter.key] || "all"}
                    onValueChange={(value) => {
                      setFilterValues((previous) => ({ ...previous, [filter.key]: value }));
                      setPage(1);
                    }}
                  >
                    <SelectTrigger className="dark:bg-slate-950"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">{filter.allLabel || `All ${filter.label}`}</SelectItem>
                      {options.map((option) => {
                        const value = option.value || option;
                        const label = option.label || option;
                        return <SelectItem key={value} value={value}>{label}</SelectItem>;
                      })}
                    </SelectContent>
                  </Select>
                </div>
              );
            })}
          </div>
        )}

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-200 dark:bg-slate-800">
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Select all rows on this page"
                    checked={allSelectedOnPage ? true : someSelectedOnPage ? "indeterminate" : false}
                    onCheckedChange={handleToggleAllOnPage}
                  />
                </TableHead>
                {config.columns.map((column) => (
                  <TableHead key={column.key} className={column.align === "right" ? "text-right" : ""}>{column.label}</TableHead>
                ))}
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={config.columns.length + 2} className="h-24 text-center">
                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" /> Loading {config.title.toLowerCase()}...
                    </div>
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={config.columns.length + 2} className="h-24 text-center text-muted-foreground">No records found</TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Select ${row.id}`}
                        checked={Boolean(selectedRows[row.id])}
                        onCheckedChange={(checked) => handleToggleRow(row, checked)}
                      />
                    </TableCell>
                    {config.columns.map((column) => (
                      <TableCell key={column.key} className={column.align === "right" ? "text-right" : ""}>{renderCell(row, column)}</TableCell>
                    ))}
                    <TableCell>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setViewOpen(true); }}>
                            <Eye className="h-4 w-4" /> View
                          </DropdownMenuItem>
                          {config.updateItem && (
                            <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setEditOpen(true); }}>
                              <Edit className="h-4 w-4" /> Edit
                            </DropdownMenuItem>
                          )}
                          {config.deleteItem && (
                            <DropdownMenuItem className="gap-2 text-destructive" onClick={() => handleDelete(row)} disabled={deletingId === row.id}>
                              <Trash2 className="h-4 w-4" /> {deletingId === row.id ? "Deleting..." : "Delete"}
                            </DropdownMenuItem>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
          <div className="flex items-center gap-2 p-4 text-sm text-muted-foreground">
            <span>Rows per page:</span>
            <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
              <SelectTrigger className="h-8 w-[72px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                {[10, 25, 50, 100].map((value) => <SelectItem key={value} value={String(value)}>{value}</SelectItem>)}
              </SelectContent>
            </Select>
            <span>{pagination.total || 0} total</span>
          </div>

          <div className="flex items-center gap-1 pr-3">
            <Button variant="ghost" size="sm" disabled={currentPage === 1} onClick={() => setPage((previous) => Math.max(1, previous - 1))}>Prev</Button>
            {pageItems.map((item, index) => typeof item === "number" ? (
              <Button
                key={`${item}-${index}`}
                className={item === currentPage ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"}
                size="sm"
                onClick={() => setPage(item)}
              >
                {item}
              </Button>
            ) : (
              <Button key={`${item}-${index}`} variant="ghost" size="sm" disabled>...</Button>
            ))}
            <Button variant="ghost" size="sm" disabled={currentPage === totalPages} onClick={() => setPage((previous) => Math.min(totalPages, previous + 1))}>Next</Button>
          </div>
        </div>
      </div>

      <DynamicViewModal
        open={viewOpen}
        onOpenChange={setViewOpen}
        title={`${config.singleTitle} details`}
        description={`Quick view of selected ${config.singleTitle.toLowerCase()}.`}
        data={selectedItem}
        fields={viewFields}
      />

      {config.createItem && (
        <DynamicFormModal
          open={addOpen}
          onOpenChange={setAddOpen}
          title={`Add ${config.singleTitle}`}
          description={`Create a new ${config.singleTitle.toLowerCase()} record.`}
          initialData={config.initialData || {}}
          fields={resolvedFormFields}
          onSubmit={(payload) => handleSave(payload, "add")}
        />
      )}

      {config.updateItem && (
        <DynamicFormModal
          open={editOpen}
          onOpenChange={setEditOpen}
          title={`Edit ${config.singleTitle}`}
          description={`Update selected ${config.singleTitle.toLowerCase()} record.`}
          initialData={mapInitialData(selectedItem, resolvedFormFields)}
          fields={resolvedFormFields}
          onSubmit={(payload) => handleSave(payload, "edit")}
        />
      )}

      <Footer />
    </div>
  );
}
