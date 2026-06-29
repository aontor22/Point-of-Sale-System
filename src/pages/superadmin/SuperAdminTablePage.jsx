import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  Edit,
  Eye,
  Loader2,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Trash2,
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

import { formatDate, getValue, normalizeStatus, renderCell } from "./superAdminConfigs";

const normalizeFormValue = (value, field) => {
  if (field?.type === "date" && value) {
    const date = new Date(value);
    if (!Number.isNaN(date.getTime())) return date.toISOString().slice(0, 10);
  }
  return value ?? "";
};

const mapInitialData = (item, fields = []) => {
  if (!item) return {};
  return fields.reduce((acc, field) => {
    acc[field.name] = normalizeFormValue(item[field.name], field);
    return acc;
  }, {});
};

const preparePayload = (payload, fields = []) => {
  const fieldMap = new Map(fields.map((field) => [field.name, field]));
  return Object.entries(payload || {}).reduce((acc, [key, value]) => {
    const field = fieldMap.get(key);
    if (field?.type === "number") {
      acc[key] = Number(value || 0);
      return acc;
    }
    acc[key] = value === "" ? null : value;
    return acc;
  }, {});
};

const buildCsv = (rows, columns) => {
  const header = columns.map((column) => column.label).join(",");
  const body = rows.map((row) =>
    columns
      .map((column) => {
        const value = getValue(row, column.key);
        const text = column.type === "date" ? formatDate(value) : value ?? "";
        return `"${String(text).replace(/"/g, '""')}"`;
      })
      .join(",")
  );
  return [header, ...body].join("\n");
};

export default function SuperAdminTablePage({ config }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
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
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const searchTimer = useRef(null);

  const params = useMemo(() => {
    const query = {
      page,
      limit: rowsPerPage,
    };
    if (search.trim()) query.search = search.trim();
    if (status !== "all") query.status = status;
    if (startDate) query.startDate = startDate.toISOString();
    if (endDate) query.endDate = endDate.toISOString();
    return query;
  }, [page, rowsPerPage, search, status, startDate, endDate]);

  const loadData = async () => {
    try {
      setLoading(true);
      const data = await config.getList(params);
      setRows(data?.[config.dataKey] || data?.items || []);
      setSummary(data?.summary || {});
      setPagination(data?.pagination || { page, limit: rowsPerPage, total: 0, totalPages: 1 });
    } catch (error) {
      console.error(`Failed to load ${config.title}`, error);
      setRows([]);
      appToast.error(error?.response?.data?.message || `Failed to load ${config.title}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(loadData, 250);
    return () => clearTimeout(searchTimer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, config.key]);

  const totalPages = Math.max(1, pagination.totalPages || 1);
  const currentPage = Math.min(page, totalPages);
  const currentPageIds = rows.map((row) => row.id);
  const allSelectedOnPage = currentPageIds.length > 0 && currentPageIds.every((id) => selectedIds.includes(id));
  const someSelectedOnPage = currentPageIds.some((id) => selectedIds.includes(id)) && !allSelectedOnPage;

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
    const requestPayload = preparePayload(payload, config.formFields || []);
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
    if (!config.deleteItem) return;
    if (!window.confirm(`Delete this ${config.singleTitle}?`)) return;

    try {
      setDeletingId(item.id);
      await config.deleteItem(item.id);
      appToast.success(`${config.singleTitle} deleted successfully`);
      await loadData();
    } catch (error) {
      console.error("Super admin delete failed", error);
      appToast.error(error?.response?.data?.message || `Failed to delete ${config.singleTitle}`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleExport = () => {
    if (!rows.length) {
      appToast.warning("No rows available for export");
      return;
    }
    const csv = buildCsv(rows, config.columns);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${config.key}-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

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
      <ProductsDate startDate={startDate} endDate={endDate} onChange={setDateRange} />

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
          <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-900" onClick={loadData}>
            <RefreshCw className="h-4 w-4" />
            Refresh
          </Button>
          {config.createItem && (
            <ButtonComponent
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
      </div>

      {config.description && <p className="text-sm text-slate-500">{config.description}</p>}

      {config.summaryCards && (
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(230px,1fr))]">
          {config.summaryCards(summary).map((card) => (
            <StatExpenseCard key={card.title} {...card} />
          ))}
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
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-42.5 dark:bg-slate-950">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {config.statusOptions.map((item) => (
                  <SelectItem key={item.value || item} value={item.value || item}>
                    {item.label || item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="ml-auto flex items-center gap-2">
            <Button size="sm" variant="outline" className="gap-2 dark:bg-slate-950" onClick={handleExport}>
              <Download className="h-4 w-4" />
              Export
            </Button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-slate-200 dark:bg-slate-800">
                <TableHead className="w-10">
                  <Checkbox
                    aria-label="Select all"
                    checked={allSelectedOnPage ? true : someSelectedOnPage ? "indeterminate" : false}
                    onCheckedChange={handleToggleAllOnPage}
                  />
                </TableHead>
                {config.columns.map((column) => (
                  <TableHead key={column.key} className={column.align === "right" ? "text-right" : ""}>
                    {column.label}
                  </TableHead>
                ))}
                <TableHead>Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={config.columns.length + 2} className="h-24 text-center">
                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading {config.title.toLowerCase()}...
                    </div>
                  </TableCell>
                </TableRow>
              ) : rows.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={config.columns.length + 2} className="h-24 text-center text-muted-foreground">
                    No records found
                  </TableCell>
                </TableRow>
              ) : (
                rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Select ${row.id}`}
                        checked={selectedIds.includes(row.id)}
                        onCheckedChange={(checked) => handleToggleRow(row.id, checked)}
                      />
                    </TableCell>
                    {config.columns.map((column) => (
                      <TableCell key={column.key} className={column.align === "right" ? "text-right" : ""}>
                        {renderCell(row, column)}
                      </TableCell>
                    ))}
                    <TableCell>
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
                          {config.updateItem && (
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
                          {config.deleteItem && (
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
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
          <div className="flex items-center text-sm text-muted-foreground">
            <span className="p-4">Row per page:</span>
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

          <div className="flex items-center gap-1 pr-3">
            <Button variant="ghost" size="sm" disabled={currentPage === 1} onClick={() => setPage((prev) => Math.max(1, prev - 1))}>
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
                <Button key={index} variant="ghost" size="sm" disabled>
                  ...
                </Button>
              )
            )}
            <Button variant="ghost" size="sm" disabled={currentPage === totalPages} onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}>
              Next
            </Button>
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
          fields={config.formFields || []}
          onSubmit={(payload) => handleSave(payload, "add")}
        />
      )}

      {config.updateItem && (
        <DynamicFormModal
          open={editOpen}
          onOpenChange={setEditOpen}
          title={`Edit ${config.singleTitle}`}
          description={`Update selected ${config.singleTitle.toLowerCase()} record.`}
          initialData={mapInitialData(selectedItem, config.formFields || [])}
          fields={config.formFields || []}
          onSubmit={(payload) => handleSave(payload, "edit")}
        />
      )}

      <Footer />
    </div>
  );
}
