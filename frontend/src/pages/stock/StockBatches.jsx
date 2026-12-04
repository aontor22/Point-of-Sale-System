import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, PackageSearch, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import ProductHeader from "@/components/ui/ProductHeader";
import Footer from "@/components/ui/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  getStockBatches,
  getStockBatchOptions,
  createStockBatch,
  updateStockBatch,
  deleteStockBatch,
} from "@/services/stockService";
import { hasPermission } from "@/utils/permissions";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";

const blankForm = {
  productId: "",
  warehouseId: "",
  storeId: "",
  batchNo: "",
  quantity: "",
  costPrice: "",
  sellingPrice: "",
  manufacturedDate: "",
  expiryDate: "",
};

const dateInputValue = (value) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};

const formatDate = (value) => {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
};

const statusClass = (status) => {
  if (status === "expired") return "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-200";
  if (status === "expiring") return "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-200";
  if (status === "ok") return "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-200";
  return "bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200";
};

export default function StockBatches() {
  const { formatMoney } = useCurrency();
  const canCreate = hasPermission("stock.batches.create");
  const canUpdate = hasPermission("stock.batches.update");
  const canDelete = hasPermission("stock.batches.delete");
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({ totalQuantity: 0, totalValue: 0, expired: 0, expiring: 0 });
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [expiryStatus, setExpiryStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(blankForm);
  const canShowForm = editing ? canUpdate : canCreate;
  const [options, setOptions] = useState({ products: [], warehouses: [], stores: [] });

  const productMap = useMemo(() => new Map(options.products.map((item) => [item.id, item])), [options.products]);

  const loadOptions = async () => {
    try {
      if (!hasPermission("stock.batches.create") && !hasPermission("stock.batches.update")) return;
      const data = await getStockBatchOptions();
      setOptions({
        products: data.products || [],
        warehouses: data.warehouses || [],
        stores: data.stores || [],
      });
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to load stock options");
    }
  };

  const loadBatches = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      const data = await getStockBatches({
        search,
        page,
        limit: 20,
        ...(expiryStatus !== "all" && { expiryStatus }),
      });
      setRows(data.batches || []);
      setSummary(data.summary || { totalQuantity: 0, totalValue: 0, expired: 0, expiring: 0 });
      setPagination(data.pagination || { page, totalPages: 1 });
    } catch (error) {
      setRows([]);
      appToast.error(error?.response?.data?.message || "Failed to load stock batches");
    } finally {
      setLoading(false);
    }
  }, [expiryStatus, search]);

  useEffect(() => {
    loadOptions();
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => loadBatches(1), 300);
    return () => window.clearTimeout(timer);
  }, [loadBatches]);

  const setField = (name, value) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      if (name === "productId") {
        const product = productMap.get(value);
        if (product) {
          next.costPrice = product.costPrice ?? next.costPrice;
          next.sellingPrice = product.price ?? next.sellingPrice;
        }
      }
      return next;
    });
  };

  const handleEdit = (row) => {
    if (!hasPermission("stock.batches.update")) return;
    setEditing(row);
    setForm({
      productId: row.productId || row.product?.id || "",
      warehouseId: row.warehouseId || "",
      storeId: row.storeId || "",
      batchNo: row.batchNo || "",
      quantity: row.quantity ?? "",
      costPrice: row.costPrice ?? "",
      sellingPrice: row.sellingPrice ?? "",
      manufacturedDate: dateInputValue(row.manufacturedDate),
      expiryDate: dateInputValue(row.expiryDate),
    });
  };

  const resetForm = () => {
    setEditing(null);
    setForm(blankForm);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!hasPermission(editing?.id ? "stock.batches.update" : "stock.batches.create") || saving) return;
    if (!form.productId) {
      appToast.warning("Please select a product");
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...form,
        quantity: Number(form.quantity || 0),
        costPrice: Number(form.costPrice || 0),
        sellingPrice: form.sellingPrice === "" ? null : Number(form.sellingPrice || 0),
        warehouseId: form.warehouseId || null,
        storeId: form.storeId || null,
      };

      if (editing?.id) {
        await updateStockBatch(editing.id, payload);
        appToast.success("Stock batch updated successfully");
      } else {
        await createStockBatch(payload);
        appToast.success("Stock batch added successfully");
      }

      resetForm();
      await loadBatches(pagination.page || 1);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to save stock batch");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row) => {
    if (!hasPermission("stock.batches.delete")) return;
    const ok = window.confirm(`Archive batch ${row.batchNo}? This will remove its available quantity.`);
    if (!ok || !hasPermission("stock.batches.delete")) return;
    try {
      await deleteStockBatch(row.id);
      appToast.success("Stock batch archived successfully");
      await loadBatches(pagination.page || 1);
    } catch (error) {
      appToast.error(error?.response?.data?.message || "Failed to archive stock batch");
    }
  };

  return (
    <div className="space-y-4">
      <ProductsDate />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ProductHeader
          title="Stock Batches"
          breadcrumbs={[{ label: "Dashboard" }, { label: "Stock Batches", active: true }]}
        />
        <Button variant="outline" onClick={() => loadBatches(pagination.page || 1)} disabled={loading}>
          {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
          Refresh
        </Button>
      </div>

      <div className="grid gap-3 md:grid-cols-4">
        <div className="rounded-lg border bg-white p-4 dark:bg-slate-800">
          <p className="text-sm text-slate-500">Batch Quantity</p>
          <p className="text-2xl font-semibold">{summary.totalQuantity || 0}</p>
        </div>
        <div className="rounded-lg border bg-white p-4 dark:bg-slate-800">
          <p className="text-sm text-slate-500">Batch Value</p>
          <p className="text-2xl font-semibold">{formatMoney(summary.totalValue || 0)}</p>
        </div>
        <div className="rounded-lg border bg-white p-4 dark:bg-slate-800">
          <p className="text-sm text-slate-500">Expiring Soon</p>
          <p className="text-2xl font-semibold text-amber-600">{summary.expiring || 0}</p>
        </div>
        <div className="rounded-lg border bg-white p-4 dark:bg-slate-800">
          <p className="text-sm text-slate-500">Expired</p>
          <p className="text-2xl font-semibold text-red-600">{summary.expired || 0}</p>
        </div>
      </div>

      <div className={`grid gap-4 ${canShowForm ? "lg:grid-cols-[360px_1fr]" : ""}`}>
        {canShowForm && <form onSubmit={handleSubmit} className="space-y-3 rounded-lg border bg-white p-4 dark:bg-slate-800">
          <div className="flex items-center gap-2 border-b pb-3">
            <PackageSearch className="h-5 w-5 text-blue-600" />
            <h3 className="font-semibold">{editing ? "Edit Batch" : "Add Batch"}</h3>
          </div>

          <label className="block text-sm font-medium">
            Product
            <select className="mt-1 w-full rounded-md border bg-white px-3 py-2 dark:bg-slate-900" value={form.productId} onChange={(e) => setField("productId", e.target.value)}>
              <option value="">Select Product</option>
              {options.products.map((item) => <option key={item.id} value={item.id}>{item.name} ({item.sku})</option>)}
            </select>
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">Batch No<Input value={form.batchNo} onChange={(e) => setField("batchNo", e.target.value)} placeholder="Auto if blank" /></label>
            <label className="block text-sm font-medium">Quantity<Input type="number" min="0" value={form.quantity} onChange={(e) => setField("quantity", e.target.value)} /></label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">Cost Price<Input type="number" step="0.01" min="0" value={form.costPrice} onChange={(e) => setField("costPrice", e.target.value)} /></label>
            <label className="block text-sm font-medium">Selling Price<Input type="number" step="0.01" min="0" value={form.sellingPrice} onChange={(e) => setField("sellingPrice", e.target.value)} /></label>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium">MFG Date<Input type="date" value={form.manufacturedDate} onChange={(e) => setField("manufacturedDate", e.target.value)} /></label>
            <label className="block text-sm font-medium">Expiry Date<Input type="date" value={form.expiryDate} onChange={(e) => setField("expiryDate", e.target.value)} /></label>
          </div>

          <label className="block text-sm font-medium">
            Warehouse
            <select className="mt-1 w-full rounded-md border bg-white px-3 py-2 dark:bg-slate-900" value={form.warehouseId} onChange={(e) => setField("warehouseId", e.target.value)}>
              <option value="">Default Warehouse</option>
              {options.warehouses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>

          <label className="block text-sm font-medium">
            Store
            <select className="mt-1 w-full rounded-md border bg-white px-3 py-2 dark:bg-slate-900" value={form.storeId} onChange={(e) => setField("storeId", e.target.value)}>
              <option value="">Default Store</option>
              {options.stores.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>

          <div className="flex gap-2 pt-2">
            <Button type="submit" disabled={saving}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
              {editing ? "Update Batch" : "Add Batch"}
            </Button>
            {editing && <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>}
          </div>
        </form>}

        <div className="space-y-3">
          <div className="flex flex-wrap gap-3 rounded-lg border bg-white p-3 dark:bg-slate-800">
            <div className="relative min-w-[240px] flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search batch, product, SKU" className="pl-9" />
            </div>
            <select className="rounded-md border bg-white px-3 py-2 dark:bg-slate-900" value={expiryStatus} onChange={(e) => setExpiryStatus(e.target.value)}>
              <option value="all">All Batches</option>
              <option value="expiring">Expiring Soon</option>
              <option value="expired">Expired</option>
              <option value="ok">Safe</option>
              <option value="no_expiry">No Expiry</option>
            </select>
          </div>

          <div className="overflow-hidden rounded-lg border bg-white dark:bg-slate-800">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-100 dark:bg-slate-900">
                  <TableHead>Batch No</TableHead>
                  <TableHead>Product</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Cost</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={8} className="py-8 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
                ) : rows.length === 0 ? (
                  <TableRow><TableCell colSpan={8} className="py-8 text-center text-slate-500">No stock batches found</TableCell></TableRow>
                ) : rows.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell className="font-medium">{row.batchNo}</TableCell>
                    <TableCell>{row.product?.name || "-"}<div className="text-xs text-slate-500">{row.product?.sku}</div></TableCell>
                    <TableCell>{row.warehouse?.name || row.store?.name || "-"}</TableCell>
                    <TableCell>{row.quantity}</TableCell>
                    <TableCell>{formatMoney(row.costPrice || 0)}</TableCell>
                    <TableCell>{formatDate(row.expiryDate)}</TableCell>
                    <TableCell><span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(row.expiryStatus)}`}>{String(row.expiryStatus || "-").replace("_", " ")}</span></TableCell>
                    <TableCell className="text-right">
                      {canUpdate && <Button size="sm" variant="outline" onClick={() => handleEdit(row)}>Edit</Button>}
                      {canDelete && <Button size="sm" variant="ghost" className="ml-1 text-red-600" onClick={() => handleDelete(row)}><Trash2 className="h-4 w-4" /></Button>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <div className="flex items-center justify-end gap-2">
            <Button variant="outline" disabled={(pagination.page || 1) <= 1 || loading} onClick={() => loadBatches((pagination.page || 1) - 1)}>Prev</Button>
            <span className="text-sm text-slate-500">Page {pagination.page || 1} of {pagination.totalPages || 1}</span>
            <Button variant="outline" disabled={(pagination.page || 1) >= (pagination.totalPages || 1) || loading} onClick={() => loadBatches((pagination.page || 1) + 1)}>Next</Button>
          </div>
        </div>
      </div>
      <Footer />
    </div>
  );
}
