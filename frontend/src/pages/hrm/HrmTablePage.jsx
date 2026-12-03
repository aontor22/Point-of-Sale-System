import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, Edit, Eye, Loader2, MoreHorizontal, Plus, Search, Trash2 } from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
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
import { can } from "@/utils/permissions";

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

const formatTime = (value) => {
  if (!value) return "-";
  if (String(value).match(/^\d{2}:\d{2}/)) return String(value).slice(0, 5);
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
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
  if (["active", "present", "approved", "paid", "completed", "full time"].includes(normalized)) return "bg-emerald-500 text-white";
  if (["pending", "processing", "late", "half day"].includes(normalized)) return "bg-amber-400 text-white";
  if (["inactive", "absent", "terminated", "rejected", "cancelled", "failed"].includes(normalized)) return "bg-red-500 text-white";
  if (["on leave", "part time", "contract", "intern"].includes(normalized)) return "bg-blue-500 text-white";
  return "bg-slate-200 text-slate-700";
};

const getValue = (row, key) => key.split(".").reduce((obj, item) => obj?.[item], row);

const renderCell = (row, column, formatMoney) => {
  const value = getValue(row, column.key);
  if (column.type === "currency") return formatMoney(value);
  if (column.type === "date") return formatDate(value);
  if (column.type === "time") return formatTime(value);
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
  if (field.type === "time") return formatTime(value);
  if (field.type === "status") return normalizeStatus(value);
  return value ?? "-";
};

export default function HrmTablePage({ config, renderExtraRowAction, refreshVersion = 0, isRowLocked }) {
  const { formatMoney } = useCurrency();
  const canCreate = !config.permissionPrefix || can(`${config.permissionPrefix}.create`);
  const canUpdate = !config.permissionPrefix || can(`${config.permissionPrefix}.update`);
  const canDelete = !config.permissionPrefix || can(`${config.permissionPrefix}.delete`);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [departmentId, setDepartmentId] = useState("all");
  const [positionId, setPositionId] = useState("all");
  const [employeeId, setEmployeeId] = useState("all");
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [options, setOptions] = useState({ departments: [], positions: [], employees: [], shifts: [] });
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const loadSequence = useRef(0);
  const invalidateLoadSequence = useCallback(() => {
    loadSequence.current++;
  }, []);

  const params = useMemo(() => {
    const query = { search, page, limit: rowsPerPage };
    if (status !== "all") query.status = status;
    if (departmentId !== "all") query.departmentId = departmentId;
    if (positionId !== "all") query.positionId = positionId;
    if (employeeId !== "all") query.employeeId = employeeId;
    if (startDate) query.startDate = startDate.toISOString();
    if (endDate) query.endDate = endDate.toISOString();
    return query;
  }, [search, page, rowsPerPage, status, departmentId, positionId, employeeId, startDate, endDate]);

  const loadOptions = useCallback(async () => {
    if (!config.getOptions) return;
    try {
      const data = await config.getOptions();
      setOptions(data || {});
    } catch (error) {
      console.error("Failed to load HRM options", error);
    }
  }, [config]);

  const loadData = useCallback(async () => {
    const sequence = ++loadSequence.current;
    try {
      setLoading(true);
      const data = await config.getList(params);
      if (sequence !== loadSequence.current) return;
      setRows(data[config.dataKey] || data.items || []);
      setSummary(data.summary || {});
      setPagination(data.pagination || { page, limit: rowsPerPage, total: 0, totalPages: 1 });
    } catch (error) {
      if (sequence !== loadSequence.current) return;
      console.error(`Failed to load ${config.title}`, error);
      setRows([]);
      appToast.error(error?.response?.data?.message || `Failed to load ${config.title}`);
    } finally {
      if (sequence === loadSequence.current) setLoading(false);
    }
  }, [config, page, params, rowsPerPage]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    const timer = setTimeout(loadData, 250);
    return () => {
      clearTimeout(timer);
      invalidateLoadSequence();
    };
  }, [loadData, refreshVersion, invalidateLoadSequence]);

  const totalPages = Math.max(1, pagination.totalPages || 1);
  const currentPage = Math.min(page, totalPages);
  const currentPageIds = rows.map((row) => row.id);
  const allSelectedOnPage = currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.includes(id));
  const someSelectedOnPage = currentPageIds.some((id) => selectedIds.includes(id)) && !allSelectedOnPage;

  const handleToggleAllOnPage = (checked) => {
    if (checked) setSelectedIds((prev) => Array.from(new Set([...prev, ...currentPageIds])));
    else {
      const pageSet = new Set(currentPageIds);
      setSelectedIds((prev) => prev.filter((id) => !pageSet.has(id)));
    }
  };

  const handleToggleRow = (id, checked) => {
    setSelectedIds((prev) => (checked ? Array.from(new Set([...prev, id])) : prev.filter((item) => item !== id)));
  };

  const normalizePayload = (payload) => {
    const next = { ...payload };
    Object.entries(next).forEach(([key, value]) => {
      if (value === "") next[key] = null;
    });
    return next;
  };

  const handleSave = async (payload, mode) => {
    if ((!config.createItem || !canCreate) && mode === "add") return;
    if ((!config.updateItem || !canUpdate) && mode === "edit") return;
    if (mode === "edit" && (isRowLocked?.(selectedItem) || isRowLocked?.(rows.find(row => row.id === selectedItem?.id)))) {
      appToast.error("Applied overtime payroll is read-only");
      return;
    }

    try {
      if (mode === "add") {
        await config.createItem(normalizePayload(payload));
        setAddOpen(false);
        appToast.success(`${config.singleTitle} created successfully`);
      } else {
        await config.updateItem(selectedItem.id, normalizePayload(payload));
        setEditOpen(false);
        appToast.success(`${config.singleTitle} updated successfully`);
      }
      await loadData();
      await loadOptions();
    } catch (error) {
      console.error("Save failed", error);
      appToast.error(error?.response?.data?.message || `Failed to save ${config.singleTitle}`);
    }
  };

  const handleDelete = async (item) => {
    if (!config.deleteItem || isRowLocked?.(item) || !canDelete) return;
    if (!window.confirm(`Delete this ${config.singleTitle}?`)) return;

    try {
      setDeletingId(item.id);
      await config.deleteItem(item.id);
      appToast.success(`${config.singleTitle} deleted successfully`);
      await loadData();
      await loadOptions();
    } catch (error) {
      console.error("Delete failed", error);
      appToast.error(error?.response?.data?.message || `Failed to delete ${config.singleTitle}`);
    } finally {
      setDeletingId(null);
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

  const getDynamicOptions = useCallback((type) => {
    if (type === "departments") return (options.departments || []).map((item) => ({ label: item.name, value: item.id }));
    if (type === "positions") return (options.positions || []).map((item) => ({ label: item.title, value: item.id }));
    if (type === "employees") return (options.employees || []).map((item) => ({ label: `${item.fullName}${item.employeeNo ? ` (${item.employeeNo})` : ""}`, value: item.id }));
    if (type === "shifts") return (options.shifts || []).map((item) => ({ label: item.name, value: item.id }));
    return [];
  }, [options]);

  const formFields = useMemo(() => {
    return (config.formFields || []).map((field) => {
      if (field.dynamicOptions) {
        return { ...field, options: getDynamicOptions(field.dynamicOptions) };
      }
      return field;
    });
  }, [config.formFields, getDynamicOptions]);

  const viewFields = useMemo(() => {
    return (config.viewFields || config.columns || []).map((column) => ({
      key: column.key,
      label: column.label,
      render: (_, row) => mapFieldValue(row, column, formatMoney),
    }));
  }, [config, formatMoney]);


  const prepareInitialData = (item = {}) => {
    const next = { ...(item || {}) };
    formFields.forEach((field) => {
      const value = next[field.name];
      if (!value) return;
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return;
      if (field.type === "date") next[field.name] = date.toISOString().slice(0, 10);
      if (field.type === "month") next[field.name] = date.toISOString().slice(0, 7);
      if (field.type === "datetime-local") next[field.name] = date.toISOString().slice(0, 16);
    });
    return next;
  };

  const exportCsv = () => {
    const cols = config.columns || [];
    const lines = [cols.map((c) => c.label).join(",")];
    rows.forEach((row) => {
      lines.push(cols.map((c) => JSON.stringify(String(mapFieldValue(row, c, formatMoney) ?? ""))).join(","));
    });
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${config.key}-export.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <ProductsDate startDate={startDate} endDate={endDate} onChange={setDateRange} />

      {config.topComponent ? config.topComponent(summary) : null}

      <div>
        <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-200">{config.title}</h1>
        <p className="text-sm text-slate-500">Dashboard &gt; {config.title}</p>
      </div>

      {config.summaryCards && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
          {config.summaryCards(summary).map((card, index) => (
            <StatExpenseCard key={index} {...card} />
          ))}
        </div>
      )}

      <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-white dark:bg-slate-900">
        <div className="flex w-full flex-wrap items-center p-3 gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={config.searchPlaceholder || `Search ${config.title}`}
              className="pl-8"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="ml-auto gap-3 flex flex-wrap">
            {config.showDepartmentFilter && (
              <Select value={departmentId} onValueChange={(value) => { setDepartmentId(value); setPage(1); }}>
                <SelectTrigger className="w-42.5"><SelectValue placeholder="Department" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Department</SelectItem>
                  {(options.departments || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
                </SelectContent>
              </Select>
            )}

            {config.showPositionFilter && (
              <Select value={positionId} onValueChange={(value) => { setPositionId(value); setPage(1); }}>
                <SelectTrigger className="w-42.5"><SelectValue placeholder="Designation" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Designation</SelectItem>
                  {(options.positions || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.title}</SelectItem>)}
                </SelectContent>
              </Select>
            )}

            {config.showEmployeeFilter && (
              <Select value={employeeId} onValueChange={(value) => { setEmployeeId(value); setPage(1); }}>
                <SelectTrigger className="w-42.5"><SelectValue placeholder="Employee" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Employees</SelectItem>
                  {(options.employees || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.fullName}</SelectItem>)}
                </SelectContent>
              </Select>
            )}

            {config.statusOptions && (
              <Select value={status} onValueChange={(value) => { setStatus(value); setPage(1); }}>
                <SelectTrigger className="w-42.5"><SelectValue placeholder="Status" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Status</SelectItem>
                  {config.statusOptions.map((item) => <SelectItem key={item.value} value={item.value}>{item.label}</SelectItem>)}
                </SelectContent>
              </Select>
            )}
          </div>

          <ButtonComponent title="Export" className="bg-green-600 text-white gap-2 hover:bg-orange-600" icon={<Download size={16} />} onClick={exportCsv} />
          {config.createItem && canCreate && (
            <ButtonComponent title={`New ${config.singleTitle}`} permission={config.permissionPrefix ? `${config.permissionPrefix}.create` : undefined} className="bg-blue-600 text-white gap-2 hover:bg-orange-600" icon={<Plus size={16} />} onClick={() => { setSelectedItem(null); setAddOpen(true); }} />
          )}
        </div>

        <div className="w-full overflow-x-auto">
          <Table className="min-w-full">
            <TableHeader>
              <TableRow className="bg-slate-200 dark:bg-slate-800">
                <TableHead className="w-10">
                  <Checkbox aria-label="Select all" checked={allSelectedOnPage ? true : someSelectedOnPage ? "indeterminate" : false} onCheckedChange={handleToggleAllOnPage} />
                </TableHead>
                {(config.columns || []).map((column) => <TableHead key={column.key} className={column.align === "right" ? "text-right" : ""}>{column.label}</TableHead>)}
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={(config.columns || []).length + 2} className="h-24 text-center"><div className="inline-flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Loading {config.title}...</div></TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={(config.columns || []).length + 2} className="h-24 text-center text-muted-foreground">No {config.title.toLowerCase()} found</TableCell></TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell><Checkbox checked={selectedIds.includes(row.id)} onCheckedChange={(checked) => handleToggleRow(row.id, checked)} /></TableCell>
                    {(config.columns || []).map((column) => <TableCell key={column.key} className={column.align === "right" ? "text-right" : ""}>{renderCell(row, column, formatMoney)}</TableCell>)}
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem className="gap-2" onClick={() => { setSelectedItem(row); setViewOpen(true); }}><Eye className="h-4 w-4" /> View</DropdownMenuItem>
                          {renderExtraRowAction?.(row)}
                          {config.updateItem && !isRowLocked?.(row) && canUpdate && <DropdownMenuItem forceVisible={Boolean(config.permissionPrefix)} className="gap-2" onClick={() => { setSelectedItem(row); setEditOpen(true); }}><Edit className="h-4 w-4" /> Edit</DropdownMenuItem>}
                          {config.deleteItem && !isRowLocked?.(row) && canDelete && <DropdownMenuItem forceVisible={Boolean(config.permissionPrefix)} className="gap-2 text-destructive" disabled={deletingId === row.id} onClick={() => handleDelete(row)}><Trash2 className="h-4 w-4" /> {deletingId === row.id ? "Deleting..." : "Delete"}</DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex w-full -mt-3 flex-wrap items-center justify-between gap-3">
          <div className="flex items-center text-sm text-muted-foreground">
            <span className="p-4">Row per page:</span>
            <Select value={String(rowsPerPage)} onValueChange={(value) => { setRowsPerPage(Number(value)); setPage(1); }}>
              <SelectTrigger className="ml-2 inline-flex h-8 w-[72px]"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10</SelectItem>
                <SelectItem value="25">25</SelectItem>
                <SelectItem value="50">50</SelectItem>
                <SelectItem value="100">100</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center gap-1 pr-4">
            <Button variant="ghost" size="sm" disabled={currentPage === 1} onClick={() => setPage((p) => Math.max(1, p - 1))}>Prev</Button>
            {pageItems.map((item, idx) => typeof item === "number" ? (
              <Button key={idx} className={item === currentPage ? "bg-blue-600 text-white hover:bg-blue-700" : "bg-white dark:bg-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-slate-600 text-slate-800"} size="sm" onClick={() => setPage(item)}>{item}</Button>
            ) : <Button key={idx} variant="ghost" size="sm" disabled>…</Button>)}
            <Button variant="ghost" size="sm" disabled={currentPage === totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))}>Next</Button>
          </div>
        </div>
      </div>

      <DynamicViewModal open={viewOpen} onOpenChange={setViewOpen} title={`${config.singleTitle} details`} description={`Quick view of the selected ${config.singleTitle.toLowerCase()}.`} data={selectedItem} fields={viewFields} imageSrc={selectedItem?.photo} imageAlt={selectedItem?.fullName} />
      <DynamicFormModal open={addOpen && canCreate} onOpenChange={setAddOpen} title={`Add ${config.singleTitle}`} description={`Create a new ${config.singleTitle.toLowerCase()} record.`} initialData={prepareInitialData(config.initialData || {})} fields={formFields} onSubmit={(payload) => handleSave(payload, "add")} />
      <DynamicFormModal open={editOpen && canUpdate} onOpenChange={setEditOpen} title={`Edit ${config.singleTitle}`} description={`Update the ${config.singleTitle.toLowerCase()} information.`} initialData={prepareInitialData(selectedItem || config.initialData || {})} fields={formFields} onSubmit={(payload) => handleSave(payload, "edit")} />

      <Footer />
    </div>
  );
}
