import React, { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Checkbox } from "@/components/ui/checkbox";

import {
  ArrowUpDown,
  Edit,
  Eye,
  Loader2,
  MoreHorizontal,
  PlusCircle,
  Search,
  Trash2,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ProductsHeader from "@/components/ui/ProductHeader";
import ButtonComponent from "@/components/ui/ChangeButton";
import ExportsButtons from "@/components/ui/ExportsButtons";
import DynamicFormModal from "@/components/common/DynamicFormModal";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import PromoVisualCard from "@/components/ui/promo/PromoVisualCard";
import { appToast } from "@/components/ui/AppToast";
import { createPromoGuard } from "@/utils/promoAccess";
import { getStoredUser } from "@/utils/permissions";
import { useCurrency } from "@/context/CurrencyContext";

const toInputDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};

const normalizeInitialData = (data = {}) => ({
  ...data,
  startDate: toInputDate(data.startDate),
  expiryDate: toInputDate(data.expiryDate),
  status: data.status ?? true,
});

export default function PromoTablePage({ config }) {
  const [, refreshAuth] = useState(0);
  useEffect(() => {
    const refresh = () => refreshAuth(value => value + 1);
    window.addEventListener("zensoft:auth-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("zensoft:auth-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);
  const user = getStoredUser();
  const identity = JSON.stringify([config.permissionScope, user?.id, user?.companyId, user?.authVersion]);
  return <PromoTableContent key={identity} config={config} />;
}

function PromoTableContent({ config }) {
  const { formatMoney: formatCurrency } = useCurrency();
  const user = getStoredUser();
  const allowed = useMemo(() => createPromoGuard(config.permissionScope), [config.permissionScope, user?.id, user?.companyId, user?.authVersion]);
  const canView = allowed("view");
  const canCreate = allowed("create");
  const canUpdate = allowed("update");
  const canDelete = allowed("delete");
  const [items, setItems] = useState([]);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [page, setPage] = useState(1);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [pagination, setPagination] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectedItem, setSelectedItem] = useState(null);
  const [viewOpen, setViewOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [formOptions, setFormOptions] = useState({});
  const editInitialData = useMemo(() => normalizeInitialData(selectedItem || config.initialData || {}), [selectedItem, config]);

  useEffect(() => {
    let active = true;

    if (!config.loadFormOptions || !((addOpen && canCreate) || (editOpen && canUpdate))) return undefined;

    config.loadFormOptions()
      .then((options) => {
        if (active && ((addOpen && allowed("create")) || (editOpen && allowed("update")))) setFormOptions(options || {});
      })
      .catch((error) => {
        console.error(`Failed to load ${config.singular} form options:`, error);
        if (active) appToast.error(`Failed to load ${config.singular.toLowerCase()} options`);
      });

    return () => {
      active = false;
    };
  }, [config, allowed, canCreate, canUpdate, addOpen, editOpen]);

  const formFields = useMemo(
    () => {
      const options = { ...formOptions };
      for (const [key, field] of [["categories", "category"], ["products", "product"]]) {
        const chosen = editOpen ? selectedItem?.[field] : null;
        if (chosen?.id && !(options[key] || []).some(item => item.id === chosen.id)) options[key] = [...(options[key] || []), chosen];
      }
      return typeof config.formFields === "function" ? config.formFields(options) : config.formFields;
    },
    [config, formOptions, selectedItem, editOpen]
  );

  const fetchItems = async ({
    pageNumber = page,
    limitNumber = rowsPerPage,
    searchText = search,
    statusValue = status,
  } = {}) => {
    if (!allowed("view")) return;
    try {
      setLoading(true);

      const params = {
        page: pageNumber,
        limit: limitNumber,
      };

      if (searchText.trim()) params.search = searchText.trim();
      if (statusValue === "Active") params.status = "true";
      if (statusValue === "Inactive") params.status = "false";

      const data = await config.service.get(params);

      if (!allowed("view")) return;
      setItems(data[config.dataKey] || data.items || []);
      setPagination(data.pagination || null);
    } catch (error) {
      console.error(`Failed to fetch ${config.title}:`, error);
      appToast.error(error.response?.data?.message || `Failed to fetch ${config.title}`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 450);

    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchItems({ searchText: debouncedSearch });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, rowsPerPage, status, debouncedSearch, config, refreshVersion, allowed, canView]);

  const totalPages = pagination?.totalPages || 1;
  const currentPage = pagination?.page || page;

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

  const currentPageIds = items.map((item) => item.id);
  const allSelectedOnPage =
    currentPageIds.length > 0 &&
    currentPageIds.every((id) => selectedIds.includes(id));
  const someSelectedOnPage =
    currentPageIds.some((id) => selectedIds.includes(id)) && !allSelectedOnPage;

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

  const normalizePayload = (formData) => config.normalizePayload(formData);

  const handleAddSave = async (formData) => {
    if (!allowed("create")) return;
    try {
      await config.service.create(normalizePayload(formData));
      if (!allowed("create")) return;
      setAddOpen(false);
      setPage(1);
      setRefreshVersion((version) => version + 1);
      appToast.success(`${config.singular} created successfully`);
    } catch (error) {
      console.error(`Failed to create ${config.singular}:`, error);
      appToast.error(error.response?.data?.message || `Failed to create ${config.singular}`);
    }
  };

  const handleEditSave = async (formData) => {
    if (!allowed("update") || !selectedItem?.id) return;

    try {
      await config.service.update(selectedItem.id, normalizePayload(formData));
      if (!allowed("update")) return;
      setEditOpen(false);
      setRefreshVersion((version) => version + 1);
      appToast.success(`${config.singular} updated successfully`);
    } catch (error) {
      console.error(`Failed to update ${config.singular}:`, error);
      appToast.error(error.response?.data?.message || `Failed to update ${config.singular}`);
    }
  };

  const handleDelete = async (item) => {
    if (!allowed("delete")) return;
    const name = config.getTitle(item);
    const confirmed = window.confirm(`Are you sure you want to delete "${name}"?`);
    if (!confirmed || !allowed("delete")) return;

    try {
      setDeletingId(item.id);
      await config.service.delete(item.id);
      if (!allowed("delete")) return;
      setRefreshVersion((version) => version + 1);
      appToast.success(`${config.singular} deleted successfully`);
    } catch (error) {
      console.error(`Failed to delete ${config.singular}:`, error);
      appToast.error(error.response?.data?.message || `Failed to delete ${config.singular}`);
    } finally {
      setDeletingId(null);
    }
  };

  if (!canView) return null;

  return (
    <div className="space-y-4">
      <ProductsDate />

      <div className="flex">
        <ProductsHeader
          title={config.title}
          breadcrumbs={[
            { label: "Dashboard" },
            { label: config.title, active: true },
          ]}
        />

        <div className="flex gap-4 items-center">
          <ExportsButtons />

          <ButtonComponent
            title={`Add ${config.singular}`}
            isVisible={canCreate}
            permission={`${config.permissionScope}.create`}
            className="bg-orange-500 text-white gap-2 hover:bg-orange-600"
            icon={<PlusCircle size={16} />}
            onClick={() => {
              if (!allowed("create")) return;
              setSelectedItem(null);
              setAddOpen(true);
            }}
          />
        </div>
      </div>

      <div className="flex-1 flex-wrap items-center justify-between gap-3 rounded-md border bg-background dark:bg-slate-900">
        <div className="flex w-full flex-1 items-center dark:bg-slate-800 p-3 gap-2">
          <div className="relative w-full max-w-sm">
            <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder={config.searchPlaceholder}
              className="pl-8 dark:bg-slate-900"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </div>

          <div className="ml-auto gap-3 flex">
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-42.5 dark:bg-slate-900">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                <SelectItem value="Active">Active</SelectItem>
                <SelectItem value="Inactive">Inactive</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        <div className="overflow-hidden">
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
                  <TableHead key={column.key} className={column.className || ""}>
                    {column.sort ? (
                      <div className="flex items-center gap-1 whitespace-nowrap">
                        <span>{column.label}</span>
                        <ArrowUpDown className="h-3.5 w-3.5" />
                      </div>
                    ) : (
                      column.label
                    )}
                  </TableHead>
                ))}

                <TableHead className="w-15 text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>

            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={config.columns.length + 2} className="h-24 text-center">
                    <div className="inline-flex items-center gap-2 text-muted-foreground">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Loading {config.title.toLowerCase()}…
                    </div>
                  </TableCell>
                </TableRow>
              ) : items.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={config.columns.length + 2} className="h-24 text-center text-muted-foreground">
                    No {config.title.toLowerCase()} found
                  </TableCell>
                </TableRow>
              ) : (
                items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Checkbox
                        aria-label={`Select ${item.id}`}
                        checked={selectedIds.includes(item.id)}
                        onCheckedChange={(checked) => handleToggleRow(item.id, checked)}
                      />
                    </TableCell>

                    {config.columns.map((column) => (
                      <TableCell key={`${item.id}-${column.key}`} className={column.className || ""}>
                        {column.render ? column.render(item[column.key], item, formatCurrency) : item[column.key] ?? "-"}
                      </TableCell>
                    ))}

                    <TableCell className="text-right">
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
                              if (!allowed("view")) return;
                              setSelectedItem(item);
                              setViewOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4" /> View
                          </DropdownMenuItem>
                          {canUpdate && <DropdownMenuItem
                            forceVisible
                            className="gap-2"
                            onClick={() => {
                              if (!allowed("update")) return;
                              setSelectedItem(item);
                              setEditOpen(true);
                            }}
                          >
                            <Edit className="h-4 w-4" /> Edit
                          </DropdownMenuItem>}
                          {canDelete && <DropdownMenuItem
                            forceVisible
                            className="gap-2 text-destructive"
                            disabled={deletingId === item.id}
                            onClick={() => handleDelete(item)}
                          >
                            <Trash2 className="h-4 w-4" />
                            {deletingId === item.id ? "Deleting..." : "Delete"}
                          </DropdownMenuItem>}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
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

        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            disabled={currentPage === 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            Prev
          </Button>

          {pageItems.map((item, index) =>
            typeof item === "number" ? (
              <Button
                key={index}
                className={
                  item === currentPage
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-white dark:bg-slate-700 dark:text-white hover:bg-gray-200 dark:hover:bg-slate-600 text-slate-800"
                }
                size="sm"
                onClick={() => setPage(item)}
              >
                {item}
              </Button>
            ) : (
              <Button key={index} variant="ghost" size="sm" disabled>
                …
              </Button>
            )
          )}

          <Button
            variant="ghost"
            size="sm"
            disabled={currentPage === totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      {selectedItem && (
        <Dialog open={viewOpen} onOpenChange={setViewOpen}>
          <DialogContent className="sm:max-w-2xl max-h-[90vh] no-scrollbar dark:bg-slate-900 overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{`${config.singular} details`}</DialogTitle>
              <DialogDescription>
                {`Quick view of the selected ${config.singular.toLowerCase()}.`}
              </DialogDescription>
            </DialogHeader>

            <div className="mt-2">
              <PromoVisualCard
                type={config.visualType || config.singular}
                item={selectedItem}
              />
            </div>

            <div className="mt-5 rounded-xl border bg-slate-50 p-4 dark:bg-slate-800/70">
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                {config.viewFields.map((field) => {
                  const value = selectedItem[field.key];

                  return (
                    <div
                      key={field.key}
                      className="rounded-lg bg-white px-3 py-2 shadow-sm dark:bg-slate-900"
                    >
                      <p className="text-xs font-semibold text-muted-foreground">
                        {field.label}
                      </p>
                      <div className="mt-1 break-words text-sm font-semibold text-slate-800 dark:text-slate-100">
                        {field.render
                          ? field.render(value, selectedItem)
                          : value ?? "-"}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}

      <DynamicFormModal
        open={addOpen && canCreate}
        onOpenChange={setAddOpen}
        title={`Add ${config.singular}`}
        description={`Create a new ${config.singular.toLowerCase()}.`}
        initialData={config.initialData || { status: true }}
        fields={formFields}
        onSubmit={handleAddSave}
      />

      <DynamicFormModal
        open={editOpen && canUpdate}
        onOpenChange={setEditOpen}
        title={`Edit ${config.singular}`}
        description={`Update ${config.singular.toLowerCase()} information.`}
        initialData={editInitialData}
        fields={formFields}
        onSubmit={handleEditSave}
      />

      <Footer />
    </div>
  );
}
