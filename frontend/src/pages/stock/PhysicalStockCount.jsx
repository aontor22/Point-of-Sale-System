import React, { useCallback, useEffect, useState } from "react";
import {
  ClipboardCheck,
  Download,
  Eye,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Save,
  ScanLine,
  Search,
  Send,
  ShieldCheck,
  Upload,
  XCircle,
} from "lucide-react";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import { appToast } from "@/components/ui/AppToast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

import { getStoredUser, hasPermission } from "@/utils/permissions";
import {
  addStockCountItem,
  approveStockCount,
  cancelStockCount,
  createStockCount,
  exportStockCount,
  getStockCount,
  getStockCountOptions,
  getStockCounts,
  postStockCount,
  reopenStockCount,
  scanStockCountItem,
  startStockCount,
  submitStockCount,
  updateStockCountItem,
} from "@/services/stockCountService";

const STATUS_OPTIONS = [
  "ALL",
  "DRAFT",
  "IN_PROGRESS",
  "SUBMITTED",
  "APPROVED",
  "POSTED",
  "CANCELLED",
];

const STATUS_CLASS = {
  DRAFT: "border-slate-200 bg-slate-100 text-slate-700",
  IN_PROGRESS: "border-blue-200 bg-blue-100 text-blue-700",
  SUBMITTED: "border-amber-200 bg-amber-100 text-amber-700",
  APPROVED: "border-violet-200 bg-violet-100 text-violet-700",
  POSTED: "border-emerald-200 bg-emerald-100 text-emerald-700",
  CANCELLED: "border-red-200 bg-red-100 text-red-700",
};

const formatStatus = (value) =>
  String(value || "")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());

const formatDateTime = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
};

const formatNumber = (value) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(
    Number(value || 0)
  );

const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;

const getDownloadName = (disposition, fallback) => {
  const match = String(disposition || "").match(/filename="?([^";]+)"?/i);
  return match?.[1] || fallback;
};

function StatusBadge({ status }) {
  return (
    <Badge variant="outline" className={STATUS_CLASS[status] || STATUS_CLASS.DRAFT}>
      {formatStatus(status)}
    </Badge>
  );
}

function SummaryCard({ label, value, helper }) {
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="px-4 py-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4">
        <div className="text-2xl font-semibold">{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
      </CardContent>
    </Card>
  );
}

export default function PhysicalStockCount() {
  const canCreate = hasPermission("stock.count.create");
  const canRecord = hasPermission("stock.count.record");
  const canSubmit = hasPermission("stock.count.submit");
  const canCancel = hasPermission("stock.count.cancel");
  const canApprove = hasPermission("stock.count.approve");
  const canReopen = hasPermission("stock.count.reopen");
  const canPost = hasPermission("stock.count.post");
  const canExport = hasPermission("stock.count.export");

  const [options, setOptions] = useState({ warehouses: [], stores: [] });
  const [inventoryProducts, setInventoryProducts] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [warehouseId, setWarehouseId] = useState("all");
  const [storeId, setStoreId] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [createOpen, setCreateOpen] = useState(false);
  const [createSaving, setCreateSaving] = useState(false);
  const [createForm, setCreateForm] = useState({
    locationType: "WAREHOUSE",
    warehouseId: "",
    storeId: "",
    notes: "",
  });

  const [detailOpen, setDetailOpen] = useState(false);
  const [selectedId, setSelectedId] = useState("");
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [itemPage, setItemPage] = useState(1);
  const [itemSearch, setItemSearch] = useState("");
  const [varianceOnly, setVarianceOnly] = useState(false);
  const [uncountedOnly, setUncountedOnly] = useState(false);
  const [itemDrafts, setItemDrafts] = useState({});
  const [savingItemId, setSavingItemId] = useState("");
  const [scanCode, setScanCode] = useState("");
  const [actionLoading, setActionLoading] = useState("");
  const [reviewerNote, setReviewerNote] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelNote, setCancelNote] = useState("");
  const [unexpectedForm, setUnexpectedForm] = useState({
    productId: "",
    batchNo: "",
    countedQuantity: 1,
    reason: "Unexpected stock found",
    note: "",
  });

  useEffect(() => {
    let mounted = true;
    getStockCountOptions()
      .then((countOptions) => {
        if (!mounted) return;
        const normalized = countOptions || {
          warehouses: [],
          stores: [],
          products: [],
        };
        setOptions({
          warehouses: normalized.warehouses || [],
          stores: normalized.stores || [],
        });
        setInventoryProducts(normalized.products || []);
      })
      .catch((error) => {
        appToast.error(errorMessage(error, "Failed to load stock-count options"));
      });
    return () => {
      mounted = false;
    };
  }, [refreshVersion]);

  const loadList = useCallback(async () => {
    try {
      setLoading(true);
      const data = await getStockCounts({
        search: search.trim() || undefined,
        status: status === "ALL" ? undefined : status,
        warehouseId: warehouseId === "all" ? undefined : warehouseId,
        storeId: storeId === "all" ? undefined : storeId,
        page: pagination.page,
        limit: pagination.limit,
      });
      setRows(data.stockCounts || []);
      setSummary(data.summary || {});
      setPagination((previous) => ({
        ...previous,
        ...(data.pagination || {}),
      }));
    } catch (error) {
      setRows([]);
      appToast.error(errorMessage(error, "Failed to load physical stock counts"));
    } finally {
      setLoading(false);
    }
  }, [search, status, warehouseId, storeId, pagination.page, pagination.limit]);

  useEffect(() => {
    const timer = setTimeout(loadList, 250);
    return () => clearTimeout(timer);
  }, [loadList, refreshVersion]);

  const loadDetail = useCallback(async () => {
    if (!selectedId) return;
    try {
      setDetailLoading(true);
      const data = await getStockCount(selectedId, {
        itemPage,
        itemLimit: 50,
        itemSearch: itemSearch.trim() || undefined,
        varianceOnly: varianceOnly || undefined,
        uncountedOnly: uncountedOnly || undefined,
      });
      setDetail(data);
      setReviewerNote(data.stockCount?.reviewerNote || "");
      setItemDrafts(
        Object.fromEntries(
          (data.items || []).map((item) => [
            item.id,
            {
              countedQuantity: item.countedQuantity ?? "",
              reason: item.reason || "",
              note: item.note || "",
            },
          ])
        )
      );
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to load stock-count detail"));
    } finally {
      setDetailLoading(false);
    }
  }, [selectedId, itemPage, itemSearch, varianceOnly, uncountedOnly]);

  useEffect(() => {
    if (!detailOpen) return;
    const timer = setTimeout(loadDetail, 180);
    return () => clearTimeout(timer);
  }, [detailOpen, loadDetail]);

  const openDetail = (id) => {
    setSelectedId(id);
    setItemPage(1);
    setItemSearch("");
    setVarianceOnly(false);
    setUncountedOnly(false);
    setDetail(null);
    setDetailOpen(true);
  };

  const handleCreate = async () => {
    if (!hasPermission("stock.count.view") || !hasPermission("stock.count.create")) return;
    const isWarehouse = createForm.locationType === "WAREHOUSE";
    if (isWarehouse && !createForm.warehouseId) {
      appToast.error("Warehouse is required");
      return;
    }
    if (!isWarehouse && !createForm.storeId) {
      appToast.error("Store is required");
      return;
    }

    try {
      setCreateSaving(true);
      const result = await createStockCount({
        warehouseId: isWarehouse ? createForm.warehouseId : undefined,
        storeId: isWarehouse ? undefined : createForm.storeId,
        notes: createForm.notes.trim() || undefined,
      });
      appToast.success(
        result.duplicate
          ? "This stock-count request was already processed"
          : "Physical stock count created"
      );
      setCreateOpen(false);
      setCreateForm({
        locationType: "WAREHOUSE",
        warehouseId: "",
        storeId: "",
        notes: "",
      });
      setRefreshVersion((value) => value + 1);
      if (result.stockCount?.id) openDetail(result.stockCount.id);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to create physical stock count"));
    } finally {
      setCreateSaving(false);
    }
  };

  const reloadAll = async () => {
    await loadDetail();
    setRefreshVersion((value) => value + 1);
  };

  const runAction = async (name, callback, successMessage) => {
    const key = { start: "stock.count.record", submit: "stock.count.submit", approve: "stock.count.approve", reopen: "stock.count.reopen", post: "stock.count.post" }[name];
    if (!key || !hasPermission("stock.count.view") || !hasPermission(key)) return;
    try {
      setActionLoading(name);
      await callback();
      appToast.success(successMessage);
      await reloadAll();
    } catch (error) {
      appToast.error(errorMessage(error, `Failed to ${name} stock count`));
    } finally {
      setActionLoading("");
    }
  };

  const handleSaveItem = async (item) => {
    if (!hasPermission("stock.count.view") || !hasPermission("stock.count.record")) return;
    const draft = itemDrafts[item.id] || {};
    if (draft.countedQuantity === "" || draft.countedQuantity == null) {
      appToast.error("Counted quantity is required");
      return;
    }
    const countedQuantity = Number(draft.countedQuantity);
    if (!Number.isInteger(countedQuantity) || countedQuantity < 0) {
      appToast.error("Counted quantity must be a non-negative whole number");
      return;
    }
    const variance = countedQuantity - Number(item.systemQuantity || 0);
    if (variance !== 0 && !String(draft.reason || "").trim()) {
      appToast.error("A variance reason is required");
      return;
    }

    try {
      setSavingItemId(item.id);
      await updateStockCountItem(selectedId, item.id, {
        countedQuantity,
        reason: String(draft.reason || "").trim() || undefined,
        note: String(draft.note || "").trim() || undefined,
      });
      appToast.success("Count item saved");
      await reloadAll();
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to save count item"));
    } finally {
      setSavingItemId("");
    }
  };

  const handleScan = async () => {
    if (!hasPermission("stock.count.view") || !hasPermission("stock.count.record")) return;
    const code = scanCode.trim();
    if (!code) return;
    try {
      setActionLoading("scan");
      await scanStockCountItem(selectedId, { code, increment: 1 });
      setScanCode("");
      appToast.success("Scanned item counted");
      await reloadAll();
    } catch (error) {
      const candidates = error?.response?.data?.data?.candidates || [];
      if (candidates.length) {
        appToast.error(
          `Multiple batches matched: ${candidates
            .slice(0, 3)
            .map((item) => item.batchNo)
            .join(", ")}. Search and select the exact line.`
        );
      } else {
        appToast.error(errorMessage(error, "Scanned code was not found"));
      }
    } finally {
      setActionLoading("");
    }
  };

  const handleCancelCount = async () => {
    if (!hasPermission("stock.count.view") || !hasPermission("stock.count.cancel")) return;
    const note = cancelNote.trim();
    if (!note) {
      appToast.error("Cancellation note is required");
      return;
    }

    try {
      setActionLoading("cancel");
      await cancelStockCount(selectedId, note);
      appToast.success("Stock count cancelled");
      setCancelOpen(false);
      setCancelNote("");
      await reloadAll();
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to cancel stock count"));
    } finally {
      setActionLoading("");
    }
  };

  const handleAddUnexpected = async () => {
    if (!hasPermission("stock.count.view") || !hasPermission("stock.count.record")) return;
    if (!unexpectedForm.productId) {
      appToast.error("Product is required");
      return;
    }
    const batchNo = unexpectedForm.batchNo.trim();
    if (!batchNo) {
      appToast.error("Batch number is required");
      return;
    }
    const countedQuantity = Number(unexpectedForm.countedQuantity);
    if (!Number.isInteger(countedQuantity) || countedQuantity < 0) {
      appToast.error("Counted quantity must be a non-negative whole number");
      return;
    }
    if (countedQuantity > 0 && !unexpectedForm.reason.trim()) {
      appToast.error("A variance reason is required for unexpected stock");
      return;
    }

    try {
      setActionLoading("add-item");
      await addStockCountItem(selectedId, {
        productId: unexpectedForm.productId,
        batchNo,
        countedQuantity,
        reason: unexpectedForm.reason.trim() || undefined,
        note: unexpectedForm.note.trim() || undefined,
      });
      appToast.success("Unexpected stock item added");
      setUnexpectedForm({
        productId: "",
        batchNo: "",
        countedQuantity: 1,
        reason: "Unexpected stock found",
        note: "",
      });
      await reloadAll();
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to add unexpected count item"));
    } finally {
      setActionLoading("");
    }
  };

  const handleExport = async (format) => {
    const owner = getStoredUser();
    if (!owner?.id || !hasPermission("stock.count.view", owner) || !hasPermission("stock.count.export", owner)) return;
    try {
      setActionLoading(`export-${format}`);
      const { blob, disposition } = await exportStockCount(selectedId, format);
      const current = getStoredUser();
      if (current?.id !== owner.id || current.companyId !== owner.companyId || current.authVersion !== owner.authVersion || !hasPermission("stock.count.view", current) || !hasPermission("stock.count.export", current)) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = getDownloadName(
        disposition,
        `${detail?.stockCount?.countNo || "stock-count"}.${format}`
      );
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to export count sheet"));
    } finally {
      setActionLoading("");
    }
  };

  const editable = ["DRAFT", "IN_PROGRESS"].includes(
    detail?.stockCount?.status
  );

  return (
    <div className="space-y-4">
      <ProductsDate />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <ProductHeader
          title="Physical Stock Count"
          breadcrumbs={[
            { label: "Dashboard" },
            { label: "Physical Stock Count", active: true },
          ]}
        />
        <div className="flex gap-2 pt-2">
          <Button
            variant="outline"
            onClick={() => setRefreshVersion((value) => value + 1)}
          >
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          {canCreate && (
            <Button onClick={() => setCreateOpen(true)}>
              <Plus className="mr-2 h-4 w-4" /> New Count
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <SummaryCard
          label="Total Sessions"
          value={formatNumber(summary.total)}
          helper="All physical count sessions"
        />
        <SummaryCard
          label="Active Counts"
          value={formatNumber(summary.active)}
          helper="Draft through approved"
        />
        <SummaryCard
          label="Awaiting Review"
          value={formatNumber(
            Number(summary.SUBMITTED || 0) + Number(summary.APPROVED || 0)
          )}
          helper="Submitted or approved"
        />
        <SummaryCard
          label="Posted"
          value={formatNumber(summary.POSTED)}
          helper="Inventory reconciled"
        />
        <SummaryCard
          label="Variance Value"
          value={formatNumber(summary.varianceValue)}
          helper="Signed value across sessions"
        />
      </div>

      <div className="flex flex-wrap gap-3 rounded-lg border bg-white p-3 dark:bg-slate-900">
        <div className="relative min-w-64 flex-1">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search count no, location or note"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPagination((previous) => ({ ...previous, page: 1 }));
            }}
          />
        </div>
        <Select
          value={status}
          onValueChange={(value) => {
            setStatus(value);
            setPagination((previous) => ({ ...previous, page: 1 }));
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Status" />
          </SelectTrigger>
          <SelectContent>
            {STATUS_OPTIONS.map((item) => (
              <SelectItem key={item} value={item}>
                {item === "ALL" ? "All Status" : formatStatus(item)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={warehouseId}
          onValueChange={(value) => {
            setWarehouseId(value);
            if (value !== "all") setStoreId("all");
            setPagination((previous) => ({ ...previous, page: 1 }));
          }}
        >
          <SelectTrigger className="w-48">
            <SelectValue placeholder="All Warehouses" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Warehouses</SelectItem>
            {options.warehouses.map((warehouse) => (
              <SelectItem key={warehouse.id} value={warehouse.id}>
                {warehouse.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={storeId}
          onValueChange={(value) => {
            setStoreId(value);
            if (value !== "all") setWarehouseId("all");
            setPagination((previous) => ({ ...previous, page: 1 }));
          }}
        >
          <SelectTrigger className="w-44">
            <SelectValue placeholder="All Stores" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Stores</SelectItem>
            {options.stores.map((store) => (
              <SelectItem key={store.id} value={store.id}>
                {store.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="overflow-hidden rounded-lg border bg-white dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-100 dark:bg-slate-800">
              <TableHead>Count No</TableHead>
              <TableHead>Location</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Items</TableHead>
              <TableHead className="text-right">System Qty</TableHead>
              <TableHead className="text-right">Counted Qty</TableHead>
              <TableHead className="text-right">Variance</TableHead>
              <TableHead>Created</TableHead>
              <TableHead className="text-right">Action</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={9} className="h-28 text-center">
                  <Loader2 className="mx-auto h-5 w-5 animate-spin" />
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={9} className="h-28 text-center text-muted-foreground">
                  No physical stock counts found
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.countNo}</TableCell>
                  <TableCell>
                    <div>{row.location?.name || "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      {formatStatus(row.locationType)}
                    </div>
                  </TableCell>
                  <TableCell><StatusBadge status={row.status} /></TableCell>
                  <TableCell className="text-right">{formatNumber(row.itemCount)}</TableCell>
                  <TableCell className="text-right">{formatNumber(row.systemQuantity)}</TableCell>
                  <TableCell className="text-right">{formatNumber(row.countedQuantity)}</TableCell>
                  <TableCell
                    className={`text-right font-medium ${
                      Number(row.varianceQuantity) < 0
                        ? "text-red-600"
                        : Number(row.varianceQuantity) > 0
                          ? "text-emerald-600"
                          : ""
                    }`}
                  >
                    {formatNumber(row.varianceQuantity)}
                  </TableCell>
                  <TableCell>{formatDateTime(row.createdAt)}</TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="outline" onClick={() => openDetail(row.id)}>
                      <Eye className="mr-2 h-4 w-4" /> View
                    </Button>
                  </TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
        <div className="flex items-center justify-between border-t p-3 text-sm">
          <span className="text-muted-foreground">
            {formatNumber(pagination.total)} session(s)
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page <= 1}
              onClick={() =>
                setPagination((previous) => ({
                  ...previous,
                  page: Math.max(1, previous.page - 1),
                }))
              }
            >
              Prev
            </Button>
            <span>Page {pagination.page} of {pagination.totalPages}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                setPagination((previous) => ({
                  ...previous,
                  page: Math.min(previous.totalPages, previous.page + 1),
                }))
              }
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      <Footer />

      <Dialog open={createOpen && canCreate} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Physical Stock Count</DialogTitle>
            <DialogDescription>
              A batch-level snapshot is created immediately. Only one open count is allowed per location.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Location Type</Label>
              <Select
                value={createForm.locationType}
                onValueChange={(value) =>
                  setCreateForm((previous) => ({
                    ...previous,
                    locationType: value,
                    warehouseId: "",
                    storeId: "",
                  }))
                }
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="WAREHOUSE">Warehouse</SelectItem>
                  <SelectItem value="STORE">Store</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {createForm.locationType === "WAREHOUSE" ? (
              <div className="space-y-2">
                <Label>Warehouse *</Label>
                <Select
                  value={createForm.warehouseId}
                  onValueChange={(value) =>
                    setCreateForm((previous) => ({ ...previous, warehouseId: value }))
                  }
                >
                  <SelectTrigger><SelectValue placeholder="Select warehouse" /></SelectTrigger>
                  <SelectContent>
                    {options.warehouses.map((warehouse) => (
                      <SelectItem key={warehouse.id} value={warehouse.id}>
                        {warehouse.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            ) : (
              <div className="space-y-2">
                <Label>Store *</Label>
                <Select
                  value={createForm.storeId}
                  onValueChange={(value) =>
                    setCreateForm((previous) => ({ ...previous, storeId: value }))
                  }
                >
                  <SelectTrigger><SelectValue placeholder="Select store" /></SelectTrigger>
                  <SelectContent>
                    {options.stores.map((store) => (
                      <SelectItem key={store.id} value={store.id}>
                        {store.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-2">
              <Label>Notes</Label>
              <Textarea
                value={createForm.notes}
                maxLength={2000}
                placeholder="Count scope, assigned team or instructions"
                onChange={(event) =>
                  setCreateForm((previous) => ({ ...previous, notes: event.target.value }))
                }
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button disabled={createSaving} onClick={handleCreate}>
              {createSaving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Create Snapshot
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[94vh] overflow-y-auto sm:max-w-[96vw] xl:max-w-7xl">
          <DialogHeader>
            <DialogTitle className="flex flex-wrap items-center gap-3">
              <ClipboardCheck className="h-5 w-5" />
              {detail?.stockCount?.countNo || "Physical Stock Count"}
              {detail?.stockCount?.status && (
                <StatusBadge status={detail.stockCount.status} />
              )}
            </DialogTitle>
            <DialogDescription>
              {detail?.stockCount?.location?.name || ""} · Snapshot {formatDateTime(detail?.stockCount?.snapshotAt)}
            </DialogDescription>
          </DialogHeader>

          {detailLoading && !detail ? (
            <div className="flex h-48 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin" />
            </div>
          ) : detail ? (
            <div className="space-y-5">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
                <SummaryCard label="Items" value={formatNumber(detail.summary.totalItems)} helper={`${detail.summary.uncountedItems} uncounted`} />
                <SummaryCard label="System Qty" value={formatNumber(detail.summary.systemQuantity)} helper={`Value ${formatNumber(detail.summary.systemValue)}`} />
                <SummaryCard label="Counted Qty" value={formatNumber(detail.summary.countedQuantity)} helper={`${detail.summary.countedItems} counted`} />
                <SummaryCard label="Excess" value={formatNumber(detail.summary.excessQuantity)} helper={`${detail.summary.excessItems} item(s)`} />
                <SummaryCard label="Shortage" value={formatNumber(detail.summary.shortageQuantity)} helper={`${detail.summary.shortageItems} item(s)`} />
                <SummaryCard label="Variance Value" value={formatNumber(detail.summary.varianceValue)} helper="Signed variance at snapshot cost" />
              </div>

              <div className="flex flex-wrap items-end gap-2 rounded-lg border p-3">
                {canRecord && detail.stockCount.status === "DRAFT" && (
                  <Button
                    variant="outline"
                    disabled={Boolean(actionLoading)}
                    onClick={() => runAction("start", () => startStockCount(selectedId), "Stock count started")}
                  >
                    <Play className="mr-2 h-4 w-4" /> Start
                  </Button>
                )}
                {canSubmit && editable && (
                  <Button
                    disabled={Boolean(actionLoading)}
                    onClick={() => runAction("submit", () => submitStockCount(selectedId), "Stock count submitted for approval")}
                  >
                    <Send className="mr-2 h-4 w-4" /> Submit
                  </Button>
                )}
                {canCancel && editable && (
                  <Button
                    variant="destructive"
                    disabled={Boolean(actionLoading)}
                    onClick={() => {
                      setCancelNote("");
                      setCancelOpen(true);
                    }}
                  >
                    <XCircle className="mr-2 h-4 w-4" /> Cancel Count
                  </Button>
                )}
                {canApprove && detail.stockCount.status === "SUBMITTED" && (
                  <Button
                    disabled={Boolean(actionLoading)}
                    onClick={() => runAction("approve", () => approveStockCount(selectedId, reviewerNote), "Stock count approved")}
                  >
                    <ShieldCheck className="mr-2 h-4 w-4" /> Approve
                  </Button>
                )}
                {canReopen && ["SUBMITTED", "APPROVED"].includes(detail.stockCount.status) && (
                  <Button
                    variant="outline"
                    disabled={Boolean(actionLoading) || !reviewerNote.trim()}
                    onClick={() => runAction("reopen", () => reopenStockCount(selectedId, reviewerNote), "Stock count returned for correction")}
                  >
                    <RotateCcw className="mr-2 h-4 w-4" /> Return for Correction
                  </Button>
                )}
                {canPost && detail.stockCount.status === "APPROVED" && (
                  <Button
                    className="bg-emerald-600 hover:bg-emerald-700"
                    disabled={Boolean(actionLoading)}
                    onClick={() => {
                      if (!window.confirm("Post this count and atomically adjust batch and product stock? This cannot be edited afterward.")) return;
                      runAction("post", () => postStockCount(selectedId), "Stock count posted and inventory reconciled");
                    }}
                  >
                    <Upload className="mr-2 h-4 w-4" /> Post Reconciliation
                  </Button>
                )}
                {canExport && (
                  <>
                    <Button variant="outline" disabled={Boolean(actionLoading)} onClick={() => handleExport("xlsx")}>
                      <Download className="mr-2 h-4 w-4" /> Excel
                    </Button>
                    <Button variant="outline" disabled={Boolean(actionLoading)} onClick={() => handleExport("csv")}>
                      <Download className="mr-2 h-4 w-4" /> CSV
                    </Button>
                  </>
                )}
              </div>

              {["SUBMITTED", "APPROVED"].includes(detail.stockCount.status) && (canApprove || canReopen) && (
                <div className="space-y-2">
                  <Label>Reviewer Note {detail.stockCount.status === "APPROVED" ? "" : "(optional for approval, required to return)"}</Label>
                  <Textarea value={reviewerNote} maxLength={2000} onChange={(event) => setReviewerNote(event.target.value)} />
                </div>
              )}

              {editable && canRecord && (
                <div className="grid gap-4 lg:grid-cols-[1fr_1.5fr]">
                  <Card className="gap-3 py-4">
                    <CardHeader className="px-4 py-0"><CardTitle className="text-base">Scan Barcode / SKU / Batch</CardTitle></CardHeader>
                    <CardContent className="space-y-2 px-4">
                      <div className="flex gap-2">
                        <Input
                          autoFocus
                          value={scanCode}
                          placeholder="Scan or type code and press Enter"
                          onChange={(event) => setScanCode(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") {
                              event.preventDefault();
                              handleScan();
                            }
                          }}
                        />
                        <Button disabled={actionLoading === "scan"} onClick={handleScan}>
                          {actionLoading === "scan" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ScanLine className="h-4 w-4" />}
                        </Button>
                      </div>
                      <p className="text-xs text-muted-foreground">A unique match increments counted quantity by one. Multiple batch matches require selecting the exact line below.</p>
                    </CardContent>
                  </Card>

                  <Card className="gap-3 py-4">
                    <CardHeader className="px-4 py-0">
                      <CardTitle className="text-base">Add Unexpected / Untracked Stock</CardTitle>
                      <p className="text-xs text-muted-foreground">Use this only when a physical batch exists at the location but was not in the system snapshot.</p>
                    </CardHeader>
                    <CardContent className="grid gap-2 px-4 sm:grid-cols-2 lg:grid-cols-3">
                      <Select
                        value={unexpectedForm.productId}
                        onValueChange={(value) =>
                          setUnexpectedForm((previous) => ({
                            ...previous,
                            productId: value,
                            batchNo: "",
                          }))
                        }
                      >
                        <SelectTrigger><SelectValue placeholder="Product" /></SelectTrigger>
                        <SelectContent>
                          {inventoryProducts.map((product) => (
                            <SelectItem key={product.id} value={product.id}>{product.name} ({product.sku})</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Input
                        placeholder="New / untracked batch number"
                        value={unexpectedForm.batchNo}
                        disabled={!unexpectedForm.productId}
                        onChange={(event) => setUnexpectedForm((previous) => ({ ...previous, batchNo: event.target.value }))}
                      />
                      <Input
                        type="number"
                        min="0"
                        step="1"
                        placeholder="Counted quantity"
                        value={unexpectedForm.countedQuantity}
                        onChange={(event) => setUnexpectedForm((previous) => ({ ...previous, countedQuantity: event.target.value }))}
                      />
                      <Input
                        placeholder="Variance reason"
                        value={unexpectedForm.reason}
                        onChange={(event) =>
                          setUnexpectedForm((previous) => ({
                            ...previous,
                            reason: event.target.value,
                          }))
                        }
                      />
                      <Input
                        placeholder="Optional note"
                        value={unexpectedForm.note}
                        onChange={(event) =>
                          setUnexpectedForm((previous) => ({
                            ...previous,
                            note: event.target.value,
                          }))
                        }
                      />
                      <Button disabled={actionLoading === "add-item"} onClick={handleAddUnexpected}>
                        {actionLoading === "add-item" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                        Add Item
                      </Button>
                    </CardContent>
                  </Card>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                <div className="relative min-w-64 flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    className="pl-9"
                    placeholder="Search product, SKU or batch"
                    value={itemSearch}
                    onChange={(event) => {
                      setItemSearch(event.target.value);
                      setItemPage(1);
                    }}
                  />
                </div>
                <Button variant={varianceOnly ? "default" : "outline"} onClick={() => { setVarianceOnly((value) => !value); setUncountedOnly(false); setItemPage(1); }}>Variance Only</Button>
                <Button variant={uncountedOnly ? "default" : "outline"} onClick={() => { setUncountedOnly((value) => !value); setVarianceOnly(false); setItemPage(1); }}>Uncounted Only</Button>
              </div>

              <div className="overflow-x-auto rounded-lg border">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-100 dark:bg-slate-800">
                      <TableHead>Product</TableHead>
                      <TableHead>Batch</TableHead>
                      <TableHead className="text-right">System</TableHead>
                      <TableHead className="min-w-28">Counted</TableHead>
                      <TableHead className="text-right">Variance</TableHead>
                      <TableHead className="min-w-56">Reason</TableHead>
                      <TableHead className="min-w-48">Note</TableHead>
                      {editable && canRecord && <TableHead>Save</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {detailLoading ? (
                      <TableRow><TableCell colSpan={8} className="h-24 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow>
                    ) : detail.items.length === 0 ? (
                      <TableRow><TableCell colSpan={8} className="h-24 text-center text-muted-foreground">No count items found</TableCell></TableRow>
                    ) : (
                      detail.items.map((item) => {
                        const draft = itemDrafts[item.id] || {};
                        const draftCount = draft.countedQuantity === "" ? null : Number(draft.countedQuantity);
                        const displayVariance = draftCount == null ? item.varianceQuantity : draftCount - item.systemQuantity;
                        return (
                          <TableRow key={item.id}>
                            <TableCell>
                              <div className="font-medium">{item.product?.name || "—"}</div>
                              <div className="text-xs text-muted-foreground">{item.product?.sku || ""}</div>
                            </TableCell>
                            <TableCell>{item.batchNo}</TableCell>
                            <TableCell className="text-right">{formatNumber(item.systemQuantity)}</TableCell>
                            <TableCell>
                              {editable && canRecord ? (
                                <Input
                                  className="w-24"
                                  type="number"
                                  min="0"
                                  step="1"
                                  value={draft.countedQuantity}
                                  onChange={(event) => setItemDrafts((previous) => ({ ...previous, [item.id]: { ...previous[item.id], countedQuantity: event.target.value } }))}
                                />
                              ) : formatNumber(item.countedQuantity)}
                            </TableCell>
                            <TableCell className={`text-right font-medium ${displayVariance < 0 ? "text-red-600" : displayVariance > 0 ? "text-emerald-600" : ""}`}>{draftCount == null && item.countedQuantity == null ? "—" : formatNumber(displayVariance)}</TableCell>
                            <TableCell>
                              {editable && canRecord ? (
                                <Input
                                  value={draft.reason}
                                  placeholder={displayVariance ? "Required for variance" : "Optional"}
                                  onChange={(event) => setItemDrafts((previous) => ({ ...previous, [item.id]: { ...previous[item.id], reason: event.target.value } }))}
                                />
                              ) : (item.reason || "—")}
                            </TableCell>
                            <TableCell>
                              {editable && canRecord ? (
                                <Input
                                  value={draft.note}
                                  placeholder="Optional note"
                                  onChange={(event) => setItemDrafts((previous) => ({ ...previous, [item.id]: { ...previous[item.id], note: event.target.value } }))}
                                />
                              ) : (item.note || "—")}
                            </TableCell>
                            {editable && canRecord && (
                              <TableCell>
                                <Button size="sm" variant="outline" disabled={savingItemId === item.id} onClick={() => handleSaveItem(item)}>
                                  {savingItemId === item.id ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                                </Button>
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })
                    )}
                  </TableBody>
                </Table>
                <div className="flex items-center justify-between border-t p-3 text-sm">
                  <span className="text-muted-foreground">{detail.itemPagination.total} item(s)</span>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="outline" disabled={itemPage <= 1} onClick={() => setItemPage((value) => Math.max(1, value - 1))}>Prev</Button>
                    <span>Page {detail.itemPagination.page} of {detail.itemPagination.totalPages}</span>
                    <Button size="sm" variant="outline" disabled={itemPage >= detail.itemPagination.totalPages} onClick={() => setItemPage((value) => Math.min(detail.itemPagination.totalPages, value + 1))}>Next</Button>
                  </div>
                </div>
              </div>

              <Card className="gap-3 py-4">
                <CardHeader className="px-4 py-0"><CardTitle className="text-base">Audit History</CardTitle></CardHeader>
                <CardContent className="space-y-3 px-4">
                  {(detail.stockCount.events || []).length === 0 ? (
                    <p className="text-sm text-muted-foreground">No lifecycle events recorded.</p>
                  ) : (
                    detail.stockCount.events.map((event) => (
                      <div key={event.id} className="flex flex-wrap items-start justify-between gap-2 border-b pb-3 last:border-0 last:pb-0">
                        <div>
                          <div className="font-medium">{formatStatus(event.action)}</div>
                          <div className="text-sm text-muted-foreground">{event.actor?.fullName || event.actor?.email || "System"}{event.note ? ` · ${event.note}` : ""}</div>
                        </div>
                        <div className="text-xs text-muted-foreground">{formatDateTime(event.createdAt)}</div>
                      </div>
                    ))
                  )}
                </CardContent>
              </Card>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog
        open={cancelOpen && canCancel}
        onOpenChange={(open) => {
          if (actionLoading === "cancel") return;
          setCancelOpen(open);
          if (!open) setCancelNote("");
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Cancel Physical Stock Count</DialogTitle>
            <DialogDescription>
              The snapshot and audit history will be retained, but inventory will not be changed.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="stock-count-cancel-note">Cancellation Note *</Label>
            <Textarea
              id="stock-count-cancel-note"
              autoFocus
              maxLength={2000}
              placeholder="Explain why this count is being cancelled"
              value={cancelNote}
              onChange={(event) => setCancelNote(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              disabled={actionLoading === "cancel"}
              onClick={() => setCancelOpen(false)}
            >
              Keep Count
            </Button>
            <Button
              variant="destructive"
              disabled={actionLoading === "cancel" || !cancelNote.trim()}
              onClick={handleCancelCount}
            >
              {actionLoading === "cancel" && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Cancel Count
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
