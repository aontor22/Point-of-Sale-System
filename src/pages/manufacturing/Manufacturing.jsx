import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Boxes,
  CheckCircle2,
  Download,
  Eye,
  Factory,
  FilePenLine,
  Loader2,
  PackageCheck,
  Play,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { saveAs } from "file-saver";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import { appToast } from "@/components/ui/AppToast";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { hasPermission } from "@/utils/permissions";
import {
  activateBom,
  archiveBom,
  cancelManufacturingOrder,
  completeManufacturingOrder,
  createBom,
  createManufacturingOrder,
  deleteBom,
  deleteManufacturingOrder,
  exportManufacturingOrder,
  getBom,
  getBoms,
  getManufacturingOptions,
  getManufacturingOrder,
  getManufacturingOrders,
  releaseManufacturingOrder,
  updateBom,
} from "@/services/manufacturingService";

const BOM_STATUSES = ["ALL", "DRAFT", "ACTIVE", "INACTIVE", "ARCHIVED"];
const ORDER_STATUSES = [
  "ALL",
  "DRAFT",
  "RELEASED",
  "IN_PROGRESS",
  "COMPLETED",
  "CANCELLED",
];

const STATUS_CLASS = {
  DRAFT: "border-amber-200 bg-amber-100 text-amber-700",
  ACTIVE: "border-emerald-200 bg-emerald-100 text-emerald-700",
  INACTIVE: "border-slate-200 bg-slate-100 text-slate-700",
  ARCHIVED: "border-slate-300 bg-slate-200 text-slate-700",
  RELEASED: "border-blue-200 bg-blue-100 text-blue-700",
  IN_PROGRESS: "border-indigo-200 bg-indigo-100 text-indigo-700",
  COMPLETED: "border-emerald-200 bg-emerald-100 text-emerald-700",
  CANCELLED: "border-red-200 bg-red-100 text-red-700",
};

const formatStatus = (value) =>
  String(value || "")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
const formatMoney = (value) =>
  `BDT ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))}`;
const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
};
const dateInputValue = (value = null) => {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString().slice(0, 10);
};
const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;
const getDownloadName = (disposition, fallback) => {
  const match = String(disposition || "").match(/filename="?([^";]+)"?/i);
  return match?.[1] || fallback;
};
const componentRow = () => ({
  key:
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  componentProductId: "",
  quantity: "1",
  wastagePercent: "0",
  note: "",
});
const emptyBomForm = () => ({
  code: "",
  name: "",
  version: "1",
  finishedProductId: "",
  yieldQuantity: "1",
  notes: "",
  items: [componentRow()],
});
const emptyOrderForm = () => ({
  bomId: "",
  locationType: "warehouse",
  warehouseId: "",
  storeId: "",
  orderNo: "",
  plannedQuantity: "1",
  outputBatchNo: "",
  manufacturedDate: dateInputValue(new Date()),
  expiryDate: "",
  notes: "",
});

function StatusBadge({ status }) {
  return (
    <Badge variant="outline" className={STATUS_CLASS[status] || STATUS_CLASS.DRAFT}>
      {formatStatus(status)}
    </Badge>
  );
}

function SummaryCard({ label, value, helper, icon: Icon }) {
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="flex flex-row items-center justify-between px-4 py-0">
        <CardTitle className="text-sm font-medium text-muted-foreground">
          {label}
        </CardTitle>
        {Icon ? <Icon className="h-4 w-4 text-muted-foreground" /> : null}
      </CardHeader>
      <CardContent className="px-4">
        <div className="text-2xl font-semibold">{value}</div>
        <p className="mt-1 text-xs text-muted-foreground">{helper}</p>
      </CardContent>
    </Card>
  );
}

export default function Manufacturing() {
  const canManageBom = hasPermission("manufacturing.bom.manage");
  const canManageOrder = hasPermission("manufacturing.order.manage");
  const canComplete = hasPermission("manufacturing.complete");

  const [tab, setTab] = useState("orders");
  const [options, setOptions] = useState({ products: [], boms: [], warehouses: [], stores: [] });
  const [refreshVersion, setRefreshVersion] = useState(0);

  const [bomRows, setBomRows] = useState([]);
  const [bomSummary, setBomSummary] = useState({});
  const [bomPagination, setBomPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [bomSearch, setBomSearch] = useState("");
  const [bomStatus, setBomStatus] = useState("ALL");
  const [bomLoading, setBomLoading] = useState(true);

  const [orderRows, setOrderRows] = useState([]);
  const [orderSummary, setOrderSummary] = useState({});
  const [orderPagination, setOrderPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatus, setOrderStatus] = useState("ALL");
  const [orderLoading, setOrderLoading] = useState(true);

  const [bomOpen, setBomOpen] = useState(false);
  const [bomEditingId, setBomEditingId] = useState("");
  const [bomForm, setBomForm] = useState(emptyBomForm);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orderForm, setOrderForm] = useState(emptyOrderForm);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [completeOpen, setCompleteOpen] = useState(false);
  const [completeTarget, setCompleteTarget] = useState(null);
  const [completeForm, setCompleteForm] = useState({ outputBatchNo: "", manufacturedDate: "", expiryDate: "" });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelNote, setCancelNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const loadOptions = useCallback(async () => {
    try {
      setOptions(await getManufacturingOptions());
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to load manufacturing options"));
    }
  }, []);

  const loadBoms = useCallback(async () => {
    try {
      setBomLoading(true);
      const result = await getBoms({
        search: bomSearch.trim() || undefined,
        status: bomStatus === "ALL" ? undefined : bomStatus,
        page: bomPagination.page,
        limit: bomPagination.limit,
      });
      setBomRows(result.boms || []);
      setBomSummary(result.summary || {});
      setBomPagination((previous) => ({ ...previous, ...(result.pagination || {}) }));
    } catch (error) {
      setBomRows([]);
      appToast.error(errorMessage(error, "Failed to load bills of material"));
    } finally {
      setBomLoading(false);
    }
  }, [bomSearch, bomStatus, bomPagination.page, bomPagination.limit]);

  const loadOrders = useCallback(async () => {
    try {
      setOrderLoading(true);
      const result = await getManufacturingOrders({
        search: orderSearch.trim() || undefined,
        status: orderStatus === "ALL" ? undefined : orderStatus,
        page: orderPagination.page,
        limit: orderPagination.limit,
      });
      setOrderRows(result.orders || []);
      setOrderSummary(result.summary || {});
      setOrderPagination((previous) => ({ ...previous, ...(result.pagination || {}) }));
    } catch (error) {
      setOrderRows([]);
      appToast.error(errorMessage(error, "Failed to load manufacturing orders"));
    } finally {
      setOrderLoading(false);
    }
  }, [orderSearch, orderStatus, orderPagination.page, orderPagination.limit]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions, refreshVersion]);
  useEffect(() => {
    const timer = setTimeout(loadBoms, 250);
    return () => clearTimeout(timer);
  }, [loadBoms, refreshVersion]);
  useEffect(() => {
    const timer = setTimeout(loadOrders, 250);
    return () => clearTimeout(timer);
  }, [loadOrders, refreshVersion]);

  const productMap = useMemo(
    () => new Map((options.products || []).map((product) => [product.id, product])),
    [options.products]
  );

  const openNewBom = () => {
    setBomEditingId("");
    setBomForm(emptyBomForm());
    setBomOpen(true);
  };

  const openEditBom = async (id) => {
    try {
      setActionLoading(`bom-edit:${id}`);
      const result = await getBom(id);
      const bom = result.bom;
      setBomEditingId(id);
      setBomForm({
        code: bom.code,
        name: bom.name,
        version: String(bom.version),
        finishedProductId: bom.finishedProductId,
        yieldQuantity: String(bom.yieldQuantity),
        notes: bom.notes || "",
        items: bom.items.map((item) => ({
          key: item.id,
          componentProductId: item.componentProductId,
          quantity: String(item.quantity),
          wastagePercent: String(item.wastagePercent || 0),
          note: item.note || "",
        })),
      });
      setBomOpen(true);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to open BOM"));
    } finally {
      setActionLoading("");
    }
  };

  const submitBom = async () => {
    try {
      setSaving(true);
      const payload = {
        ...bomForm,
        version: Number(bomForm.version),
        yieldQuantity: Number(bomForm.yieldQuantity),
        items: bomForm.items.map((item, index) => ({
          componentProductId: item.componentProductId,
          quantity: Number(item.quantity),
          wastagePercent: Number(item.wastagePercent || 0),
          sortOrder: index,
          note: item.note,
        })),
      };
      if (bomEditingId) {
        await updateBom(bomEditingId, payload);
        appToast.success("Bill of material updated");
      } else {
        await createBom(payload);
        appToast.success("Bill of material created");
      }
      setBomOpen(false);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to save bill of material"));
    } finally {
      setSaving(false);
    }
  };

  const runBomAction = async (type, row) => {
    try {
      setActionLoading(`${type}:${row.id}`);
      if (type === "activate") {
        await activateBom(row.id);
        appToast.success("BOM activated");
      } else if (type === "archive") {
        await archiveBom(row.id);
        appToast.success("BOM archived");
      } else if (type === "delete") {
        if (!window.confirm(`Delete draft BOM ${row.code} v${row.version}?`)) return;
        await deleteBom(row.id);
        appToast.success("BOM deleted");
      }
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "BOM action failed"));
    } finally {
      setActionLoading("");
    }
  };

  const openNewOrder = () => {
    setOrderForm(emptyOrderForm());
    setOrderOpen(true);
  };

  const submitOrder = async () => {
    try {
      setSaving(true);
      await createManufacturingOrder({
        bomId: orderForm.bomId,
        orderNo: orderForm.orderNo,
        plannedQuantity: Number(orderForm.plannedQuantity),
        outputBatchNo: orderForm.outputBatchNo,
        manufacturedDate: orderForm.manufacturedDate || undefined,
        expiryDate: orderForm.expiryDate || undefined,
        notes: orderForm.notes,
        warehouseId: orderForm.locationType === "warehouse" ? orderForm.warehouseId : undefined,
        storeId: orderForm.locationType === "store" ? orderForm.storeId : undefined,
      });
      appToast.success("Manufacturing order created");
      setOrderOpen(false);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to create manufacturing order"));
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id) => {
    try {
      setDetailLoading(true);
      setDetailOpen(true);
      const result = await getManufacturingOrder(id);
      setDetail(result.order);
    } catch (error) {
      setDetailOpen(false);
      appToast.error(errorMessage(error, "Failed to load manufacturing order"));
    } finally {
      setDetailLoading(false);
    }
  };

  const runRelease = async (row) => {
    try {
      setActionLoading(`release:${row.id}`);
      await releaseManufacturingOrder(row.id);
      appToast.success("Manufacturing order released and materials planned");
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to release manufacturing order"));
    } finally {
      setActionLoading("");
    }
  };

  const openComplete = (row) => {
    setCompleteTarget(row);
    setCompleteForm({
      outputBatchNo: row.outputBatchNo || `MFG-${row.orderNo}`,
      manufacturedDate: dateInputValue(row.manufacturedDate || new Date()),
      expiryDate: dateInputValue(row.expiryDate),
    });
    setCompleteOpen(true);
  };

  const submitComplete = async () => {
    try {
      setSaving(true);
      await completeManufacturingOrder(completeTarget.id, {
        completedQuantity: completeTarget.plannedQuantity,
        outputBatchNo: completeForm.outputBatchNo,
        manufacturedDate: completeForm.manufacturedDate || undefined,
        expiryDate: completeForm.expiryDate || undefined,
      });
      appToast.success("Manufacturing completed and stock posted");
      setCompleteOpen(false);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to complete manufacturing order"));
    } finally {
      setSaving(false);
    }
  };

  const submitCancel = async () => {
    try {
      setSaving(true);
      await cancelManufacturingOrder(cancelTarget.id, cancelNote);
      appToast.success("Manufacturing order cancelled");
      setCancelOpen(false);
      setCancelNote("");
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to cancel manufacturing order"));
    } finally {
      setSaving(false);
    }
  };

  const runDeleteOrder = async (row) => {
    if (!window.confirm(`Delete draft manufacturing order ${row.orderNo}?`)) return;
    try {
      setActionLoading(`delete-order:${row.id}`);
      await deleteManufacturingOrder(row.id);
      appToast.success("Manufacturing order deleted");
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to delete manufacturing order"));
    } finally {
      setActionLoading("");
    }
  };

  const runExport = async (row, format) => {
    try {
      setActionLoading(`export:${row.id}:${format}`);
      const response = await exportManufacturingOrder(row.id, format);
      saveAs(
        response.data,
        getDownloadName(response.headers?.["content-disposition"], `${row.orderNo}.${format}`)
      );
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to export manufacturing order"));
    } finally {
      setActionLoading("");
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <ProductHeader title="BOM & Manufacturing" />
      <main className="flex-1 space-y-5 p-4 md:p-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-semibold">BOM, Assembly & Manufacturing</h1>
            <p className="text-sm text-muted-foreground">
              Define material recipes, plan exact FIFO batches and post finished goods atomically.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <ProductsDate />
            <Button variant="outline" onClick={() => setRefreshVersion((value) => value + 1)}>
              <RefreshCw className="mr-2 h-4 w-4" /> Refresh
            </Button>
            {tab === "boms" && canManageBom ? (
              <Button onClick={openNewBom}><Plus className="mr-2 h-4 w-4" /> New BOM</Button>
            ) : null}
            {tab === "orders" && canManageOrder ? (
              <Button onClick={openNewOrder}><Plus className="mr-2 h-4 w-4" /> New Order</Button>
            ) : null}
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Active BOMs" value={bomSummary.ACTIVE || 0} helper="Current production recipes" icon={Boxes} />
          <SummaryCard label="Released Orders" value={orderSummary.RELEASED || 0} helper="Materials allocated, waiting to post" icon={Play} />
          <SummaryCard label="Completed Units" value={orderSummary.completedUnits || 0} helper="Finished units posted" icon={PackageCheck} />
          <SummaryCard label="Material Cost" value={formatMoney(orderSummary.materialCost)} helper="Completed manufacturing value" icon={Factory} />
        </div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="orders">Manufacturing Orders</TabsTrigger>
            <TabsTrigger value="boms">Bills of Material</TabsTrigger>
          </TabsList>

          <TabsContent value="boms">
            <Card>
              <CardContent className="space-y-4 p-4">
                <div className="grid gap-3 md:grid-cols-[1fr_220px]">
                  <div className="relative">
                    <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input value={bomSearch} onChange={(event) => { setBomSearch(event.target.value); setBomPagination((p) => ({ ...p, page: 1 })); }} placeholder="Search BOM, finished product or SKU" className="pl-9" />
                  </div>
                  <Select value={bomStatus} onValueChange={(value) => { setBomStatus(value); setBomPagination((p) => ({ ...p, page: 1 })); }}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{BOM_STATUSES.map((item) => <SelectItem key={item} value={item}>{formatStatus(item)}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader><TableRow><TableHead>Code</TableHead><TableHead>Finished Product</TableHead><TableHead>Version</TableHead><TableHead>Yield</TableHead><TableHead>Components</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {bomLoading ? <TableRow><TableCell colSpan={7} className="h-28 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow> : bomRows.length ? bomRows.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell><div className="font-medium">{row.code}</div><div className="text-xs text-muted-foreground">{row.name}</div></TableCell>
                          <TableCell><div>{row.finishedProduct?.name || "—"}</div><div className="text-xs text-muted-foreground">{row.finishedProduct?.sku || ""}</div></TableCell>
                          <TableCell>v{row.version}</TableCell><TableCell>{row.yieldQuantity}</TableCell><TableCell>{row.items?.length || 0}</TableCell><TableCell><StatusBadge status={row.status} /></TableCell>
                          <TableCell><div className="flex justify-end gap-1">
                            {canManageBom && row.status === "DRAFT" ? <Button size="icon" variant="ghost" onClick={() => openEditBom(row.id)} disabled={actionLoading === `bom-edit:${row.id}`}><FilePenLine className="h-4 w-4" /></Button> : null}
                            {canManageBom && ["DRAFT", "INACTIVE"].includes(row.status) ? <Button size="icon" variant="ghost" onClick={() => runBomAction("activate", row)}><CheckCircle2 className="h-4 w-4 text-emerald-600" /></Button> : null}
                            {canManageBom && row.status !== "ARCHIVED" ? <Button size="icon" variant="ghost" onClick={() => runBomAction("archive", row)}><Archive className="h-4 w-4" /></Button> : null}
                            {canManageBom && row.status === "DRAFT" ? <Button size="icon" variant="ghost" onClick={() => runBomAction("delete", row)}><Trash2 className="h-4 w-4 text-red-600" /></Button> : null}
                          </div></TableCell>
                        </TableRow>
                      )) : <TableRow><TableCell colSpan={7} className="h-28 text-center text-muted-foreground">No BOM revisions found.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
                <Pagination pagination={bomPagination} setPagination={setBomPagination} />
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="orders">
            <Card>
              <CardContent className="space-y-4 p-4">
                <div className="grid gap-3 md:grid-cols-[1fr_220px]">
                  <div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input value={orderSearch} onChange={(event) => { setOrderSearch(event.target.value); setOrderPagination((p) => ({ ...p, page: 1 })); }} placeholder="Search order, BOM, batch, product or SKU" className="pl-9" /></div>
                  <Select value={orderStatus} onValueChange={(value) => { setOrderStatus(value); setOrderPagination((p) => ({ ...p, page: 1 })); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{ORDER_STATUSES.map((item) => <SelectItem key={item} value={item}>{formatStatus(item)}</SelectItem>)}</SelectContent></Select>
                </div>
                <div className="overflow-x-auto rounded-md border">
                  <Table>
                    <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Finished Product</TableHead><TableHead>BOM</TableHead><TableHead>Location</TableHead><TableHead>Plan / Done</TableHead><TableHead className="text-right">Cost</TableHead><TableHead>Status</TableHead><TableHead className="text-right">Actions</TableHead></TableRow></TableHeader>
                    <TableBody>
                      {orderLoading ? <TableRow><TableCell colSpan={8} className="h-28 text-center"><Loader2 className="mx-auto h-5 w-5 animate-spin" /></TableCell></TableRow> : orderRows.length ? orderRows.map((row) => (
                        <TableRow key={row.id}>
                          <TableCell><div className="font-medium">{row.orderNo}</div><div className="text-xs text-muted-foreground">{formatDate(row.createdAt)}</div></TableCell>
                          <TableCell><div>{row.finishedProduct?.name || "—"}</div><div className="text-xs text-muted-foreground">{row.outputBatchNo || "Batch pending"}</div></TableCell>
                          <TableCell>{row.bom?.code} v{row.bom?.version}</TableCell><TableCell>{row.warehouse?.name || row.store?.name || "—"}</TableCell><TableCell>{row.plannedQuantity} / {row.completedQuantity}</TableCell><TableCell className="text-right">{formatMoney(row.totalMaterialCost)}</TableCell><TableCell><StatusBadge status={row.status} /></TableCell>
                          <TableCell><div className="flex justify-end gap-1">
                            <Button size="icon" variant="ghost" onClick={() => openDetail(row.id)}><Eye className="h-4 w-4" /></Button>
                            <Button size="icon" variant="ghost" onClick={() => runExport(row, "xlsx")}><Download className="h-4 w-4" /></Button>
                            {canManageOrder && row.status === "DRAFT" ? <Button size="icon" variant="ghost" title="Release Order" aria-label="Release Order" onClick={() => runRelease(row)} disabled={actionLoading === `release:${row.id}`}><Play className="h-4 w-4 text-blue-600" /></Button> : null}
                            {canComplete && row.status === "RELEASED" ? <Button size="icon" variant="ghost" title="Complete & Post" aria-label="Complete & Post" onClick={() => openComplete(row)}><PackageCheck className="h-4 w-4 text-emerald-600" /></Button> : null}
                            {canManageOrder && ["DRAFT", "RELEASED"].includes(row.status) ? <Button size="icon" variant="ghost" onClick={() => { setCancelTarget(row); setCancelNote(""); setCancelOpen(true); }}><XCircle className="h-4 w-4 text-orange-600" /></Button> : null}
                            {canManageOrder && row.status === "DRAFT" ? <Button size="icon" variant="ghost" onClick={() => runDeleteOrder(row)}><Trash2 className="h-4 w-4 text-red-600" /></Button> : null}
                          </div></TableCell>
                        </TableRow>
                      )) : <TableRow><TableCell colSpan={8} className="h-28 text-center text-muted-foreground">No manufacturing orders found.</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
                <Pagination pagination={orderPagination} setPagination={setOrderPagination} />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <Footer />

      <BomDialog open={bomOpen} setOpen={setBomOpen} form={bomForm} setForm={setBomForm} products={options.products || []} productMap={productMap} editing={Boolean(bomEditingId)} saving={saving} submit={submitBom} />
      <OrderDialog open={orderOpen} setOpen={setOrderOpen} form={orderForm} setForm={setOrderForm} options={options} saving={saving} submit={submitOrder} />

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
          <DialogHeader><DialogTitle>Manufacturing Order Details</DialogTitle><DialogDescription>Exact planned/consumed batches, output and lifecycle history.</DialogDescription></DialogHeader>
          {detailLoading ? <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" /> : detail ? <OrderDetail order={detail} /> : null}
        </DialogContent>
      </Dialog>

      <Dialog open={completeOpen} onOpenChange={(open) => !saving && setCompleteOpen(open)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Complete Manufacturing</DialogTitle><DialogDescription>This atomic action consumes all released material batches and posts the full planned output.</DialogDescription></DialogHeader>
          <div className="space-y-4"><div className="space-y-2"><Label>Output Batch No *</Label><Input value={completeForm.outputBatchNo} onChange={(event) => setCompleteForm((p) => ({ ...p, outputBatchNo: event.target.value }))} /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Manufactured Date</Label><Input type="date" value={completeForm.manufacturedDate} onChange={(event) => setCompleteForm((p) => ({ ...p, manufacturedDate: event.target.value }))} /></div><div className="space-y-2"><Label>Expiry Date</Label><Input type="date" value={completeForm.expiryDate} onChange={(event) => setCompleteForm((p) => ({ ...p, expiryDate: event.target.value }))} /></div></div></div>
          <DialogFooter><Button variant="outline" onClick={() => setCompleteOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submitComplete} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PackageCheck className="mr-2 h-4 w-4" />}Complete & Post</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={(open) => !saving && setCancelOpen(open)}>
        <DialogContent><DialogHeader><DialogTitle>Cancel Manufacturing Order</DialogTitle><DialogDescription>Draft or released orders can be cancelled before inventory is posted.</DialogDescription></DialogHeader><div className="space-y-2"><Label>Cancellation Note *</Label><Textarea value={cancelNote} onChange={(event) => setCancelNote(event.target.value)} /></div><DialogFooter><Button variant="outline" onClick={() => setCancelOpen(false)} disabled={saving}>Back</Button><Button variant="destructive" onClick={submitCancel} disabled={saving || !cancelNote.trim()}>Cancel Order</Button></DialogFooter></DialogContent>
      </Dialog>
    </div>
  );
}

function Pagination({ pagination, setPagination }) {
  return <div className="flex items-center justify-between text-sm"><span className="text-muted-foreground">{pagination.total} record{pagination.total === 1 ? "" : "s"}</span><div className="flex items-center gap-2"><Button size="sm" variant="outline" disabled={pagination.page <= 1} onClick={() => setPagination((p) => ({ ...p, page: p.page - 1 }))}>Previous</Button><span>Page {pagination.page} of {pagination.totalPages}</span><Button size="sm" variant="outline" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination((p) => ({ ...p, page: p.page + 1 }))}>Next</Button></div></div>;
}

function BomDialog({ open, setOpen, form, setForm, products, productMap, editing, saving, submit }) {
  const updateItem = (key, field, value) => setForm((previous) => ({ ...previous, items: previous.items.map((item) => item.key === key ? { ...item, [field]: value } : item) }));
  return <Dialog open={open} onOpenChange={(value) => !saving && setOpen(value)}><DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit Draft BOM" : "New Bill of Material"}</DialogTitle><DialogDescription>Activated revisions are immutable. Create a new version for later recipe changes.</DialogDescription></DialogHeader><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><div className="space-y-2"><Label>BOM Code *</Label><Input value={form.code} onChange={(event) => setForm((p) => ({ ...p, code: event.target.value }))} placeholder="Auto generated when blank" /></div><div className="space-y-2"><Label>Version *</Label><Input type="number" min="1" value={form.version} onChange={(event) => setForm((p) => ({ ...p, version: event.target.value }))} /></div><div className="space-y-2 md:col-span-2"><Label>BOM Name *</Label><Input value={form.name} onChange={(event) => setForm((p) => ({ ...p, name: event.target.value }))} /></div><div className="space-y-2 md:col-span-2"><Label>Finished Product *</Label><Select value={form.finishedProductId} onValueChange={(value) => setForm((p) => ({ ...p, finishedProductId: value, items: p.items.map((item) => item.componentProductId === value ? { ...item, componentProductId: "" } : item) }))}><SelectTrigger><SelectValue placeholder="Select finished product" /></SelectTrigger><SelectContent>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.name} — {product.sku}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Yield Quantity *</Label><Input type="number" min="1" value={form.yieldQuantity} onChange={(event) => setForm((p) => ({ ...p, yieldQuantity: event.target.value }))} /></div><div className="space-y-2"><Label>Finished Product Cost</Label><Input disabled value={formatMoney(productMap.get(form.finishedProductId)?.costPrice)} /></div><div className="space-y-2 md:col-span-2 xl:col-span-4"><Label>Notes</Label><Textarea value={form.notes} onChange={(event) => setForm((p) => ({ ...p, notes: event.target.value }))} /></div></div><div className="space-y-3"><div className="flex items-center justify-between"><div><h3 className="font-medium">Components</h3><p className="text-xs text-muted-foreground">Required quantity is scaled by order output and wastage.</p></div><Button type="button" variant="outline" onClick={() => setForm((p) => ({ ...p, items: [...p.items, componentRow()] }))}><Plus className="mr-2 h-4 w-4" /> Add Component</Button></div>{form.items.map((item, index) => <div key={item.key} className="grid gap-3 rounded-md border p-3 md:grid-cols-[1fr_140px_140px_1fr_auto]"><div className="space-y-2"><Label>Component {index + 1} *</Label><Select value={item.componentProductId} onValueChange={(value) => updateItem(item.key, "componentProductId", value)}><SelectTrigger><SelectValue placeholder="Select component" /></SelectTrigger><SelectContent>{products.filter((product) => product.id !== form.finishedProductId).map((product) => <SelectItem key={product.id} value={product.id}>{product.name} — {product.sku} ({product.quantity})</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Quantity *</Label><Input type="number" min="1" value={item.quantity} onChange={(event) => updateItem(item.key, "quantity", event.target.value)} /></div><div className="space-y-2"><Label>Wastage %</Label><Input type="number" min="0" max="100" step="0.01" value={item.wastagePercent} onChange={(event) => updateItem(item.key, "wastagePercent", event.target.value)} /></div><div className="space-y-2"><Label>Note</Label><Input value={item.note} onChange={(event) => updateItem(item.key, "note", event.target.value)} /></div><div className="flex items-end"><Button type="button" size="icon" variant="ghost" disabled={form.items.length === 1} onClick={() => setForm((p) => ({ ...p, items: p.items.filter((row) => row.key !== item.key) }))}><Trash2 className="h-4 w-4 text-red-600" /></Button></div></div>)}</div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submit} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{editing ? "Save Draft" : "Create Draft"}</Button></DialogFooter></DialogContent></Dialog>;
}

function OrderDialog({ open, setOpen, form, setForm, options, saving, submit }) {
  const selectedBom = (options.boms || []).find((bom) => bom.id === form.bomId);
  return <Dialog open={open} onOpenChange={(value) => !saving && setOpen(value)}><DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>New Manufacturing Order</DialogTitle><DialogDescription>Release will plan exact FEFO/FIFO batches. Completion will revalidate and post stock atomically.</DialogDescription></DialogHeader><div className="grid gap-4 md:grid-cols-2"><div className="space-y-2 md:col-span-2"><Label>Active BOM *</Label><Select value={form.bomId} onValueChange={(value) => setForm((p) => ({ ...p, bomId: value }))}><SelectTrigger><SelectValue placeholder="Select active BOM" /></SelectTrigger><SelectContent>{(options.boms || []).map((bom) => <SelectItem key={bom.id} value={bom.id}>{bom.code} v{bom.version} — {bom.finishedProduct?.name}</SelectItem>)}</SelectContent></Select>{selectedBom ? <p className="text-xs text-muted-foreground">Yield {selectedBom.yieldQuantity}; {selectedBom.items?.length || 0} components</p> : null}</div><div className="space-y-2"><Label>Order No</Label><Input value={form.orderNo} onChange={(event) => setForm((p) => ({ ...p, orderNo: event.target.value }))} placeholder="Auto generated when blank" /></div><div className="space-y-2"><Label>Planned Output *</Label><Input type="number" min="1" value={form.plannedQuantity} onChange={(event) => setForm((p) => ({ ...p, plannedQuantity: event.target.value }))} /></div><div className="space-y-2"><Label>Location Type *</Label><Select value={form.locationType} onValueChange={(value) => setForm((p) => ({ ...p, locationType: value, warehouseId: "", storeId: "" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="warehouse">Warehouse</SelectItem><SelectItem value="store">Store</SelectItem></SelectContent></Select></div><div className="space-y-2"><Label>{form.locationType === "warehouse" ? "Warehouse" : "Store"} *</Label>{form.locationType === "warehouse" ? <Select value={form.warehouseId} onValueChange={(value) => setForm((p) => ({ ...p, warehouseId: value }))}><SelectTrigger><SelectValue placeholder="Select warehouse" /></SelectTrigger><SelectContent>{(options.warehouses || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select> : <Select value={form.storeId} onValueChange={(value) => setForm((p) => ({ ...p, storeId: value }))}><SelectTrigger><SelectValue placeholder="Select store" /></SelectTrigger><SelectContent>{(options.stores || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>}</div><div className="space-y-2 md:col-span-2"><Label>Output Batch No</Label><Input value={form.outputBatchNo} onChange={(event) => setForm((p) => ({ ...p, outputBatchNo: event.target.value }))} placeholder="Defaults to MFG-{order number}" /></div><div className="space-y-2"><Label>Manufactured Date</Label><Input type="date" value={form.manufacturedDate} onChange={(event) => setForm((p) => ({ ...p, manufacturedDate: event.target.value }))} /></div><div className="space-y-2"><Label>Expiry Date</Label><Input type="date" value={form.expiryDate} onChange={(event) => setForm((p) => ({ ...p, expiryDate: event.target.value }))} /></div><div className="space-y-2 md:col-span-2"><Label>Notes</Label><Textarea value={form.notes} onChange={(event) => setForm((p) => ({ ...p, notes: event.target.value }))} /></div></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submit} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Create Order</Button></DialogFooter></DialogContent></Dialog>;
}

function OrderDetail({ order }) {
  return <div className="space-y-5"><div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4"><Info label="Order" value={order.orderNo} /><Info label="Status" value={<StatusBadge status={order.status} />} /><Info label="Finished Product" value={order.finishedProduct?.name} /><Info label="Location" value={order.warehouse?.name || order.store?.name} /><Info label="BOM" value={`${order.bom?.code || ""} v${order.bom?.version || ""}`} /><Info label="Plan / Completed" value={`${order.plannedQuantity} / ${order.completedQuantity}`} /><Info label="Output Batch" value={order.outputBatchNo || "—"} /><Info label="Material Cost" value={formatMoney(order.totalMaterialCost)} /></div><div><h3 className="mb-2 font-medium">Material Batches</h3><div className="overflow-x-auto rounded-md border"><Table><TableHeader><TableRow><TableHead>Component</TableHead><TableHead>Batch</TableHead><TableHead>Planned</TableHead><TableHead>Consumed</TableHead><TableHead className="text-right">Unit Cost</TableHead><TableHead className="text-right">Total</TableHead></TableRow></TableHeader><TableBody>{(order.materials || []).length ? order.materials.map((row) => <TableRow key={row.id}><TableCell>{row.componentProduct?.name}</TableCell><TableCell>{row.productBatch?.batchNo}</TableCell><TableCell>{row.plannedQuantity}</TableCell><TableCell>{row.consumedQuantity}</TableCell><TableCell className="text-right">{formatMoney(row.unitCost)}</TableCell><TableCell className="text-right">{formatMoney(row.totalCost)}</TableCell></TableRow>) : <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground">Release the order to allocate material batches.</TableCell></TableRow>}</TableBody></Table></div></div>{order.output ? <div><h3 className="mb-2 font-medium">Output</h3><div className="rounded-md border p-3 text-sm">{order.output.product?.name} — batch {order.output.productBatch?.batchNo} — {order.output.quantity} units at {formatMoney(order.output.unitCost)}</div></div> : null}<div><h3 className="mb-2 font-medium">Lifecycle</h3><div className="space-y-2">{(order.events || []).map((event) => <div key={event.id} className="flex items-center justify-between rounded-md border p-3 text-sm"><div><span className="font-medium">{formatStatus(event.action)}</span>{event.note ? <span className="text-muted-foreground"> — {event.note}</span> : null}</div><div className="text-xs text-muted-foreground">{event.actor?.fullName || "System"} · {formatDate(event.createdAt)}</div></div>)}</div></div></div>;
}

function Info({ label, value }) {
  return <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-medium">{value || "—"}</div></div>;
}
