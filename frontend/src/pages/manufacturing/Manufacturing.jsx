import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Archive,
  Boxes,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  Factory,
  FilePenLine,
  Loader2,
  MoreHorizontal,
  PackageCheck,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shuffle,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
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
import { getStoredUser, hasPermission } from "@/utils/permissions";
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
  replanManufacturingMaterials,
  reverseManufacturingCompletion,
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
    <Card className="gap-2 border-slate-200 py-4 shadow-sm dark:border-slate-700 dark:bg-slate-900">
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
  const canViewBom = hasPermission("manufacturing.bom.view");
  const canViewOrder = hasPermission("manufacturing.order.view");
  const allowed = (action) => hasPermission(`manufacturing.${action.startsWith("bom.") ? "bom" : "order"}.view`) && hasPermission(`manufacturing.${action}`);
  const canBomCreate = allowed("bom.create");
  const canBomUpdate = allowed("bom.update");
  const canBomActivate = allowed("bom.activate");
  const canBomArchive = allowed("bom.archive");
  const canBomDelete = allowed("bom.delete");
  const canOrderCreate = allowed("order.create");
  const canOrderRelease = allowed("order.release");
  const canOrderReplan = allowed("order.replan");
  const canOrderCancel = allowed("order.cancel");
  const canOrderDelete = allowed("order.delete");
  const canOrderExport = allowed("order.export");
  const canComplete = allowed("complete");
  const canReverse = allowed("reverse");
  const needsOptions = canBomCreate || canBomUpdate || canOrderCreate;
  const [selectedTab, setTab] = useState("orders");
  const tab = selectedTab === "boms" && canViewBom ? "boms" : canViewOrder ? "orders" : "boms";
  const [options, setOptions] = useState({ products: [], boms: [], warehouses: [], stores: [] });
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [summaryVisible, setSummaryVisible] = useState(true);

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
  const [completeForm, setCompleteForm] = useState({ completedQuantity: "", outputBatchNo: "", manufacturedDate: "", expiryDate: "" });
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelNote, setCancelNote] = useState("");
  const [reverseOpen, setReverseOpen] = useState(false);
  const [reverseTarget, setReverseTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState("");
  const [replanOpen, setReplanOpen] = useState(false);
  const [replanTarget, setReplanTarget] = useState(null);
  const [replanReason, setReplanReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const loadOptions = useCallback(async () => {
    if (!needsOptions) { setOptions({ products: [], boms: [], warehouses: [], stores: [] }); return; }
    try {
      setOptions(await getManufacturingOptions());
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to load manufacturing options"));
    }
  }, [needsOptions]);

  const loadBoms = useCallback(async () => {
    if (!hasPermission("manufacturing.bom.view")) return;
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
  }, [canViewBom, bomSearch, bomStatus, bomPagination.page, bomPagination.limit]);

  const loadOrders = useCallback(async () => {
    if (!hasPermission("manufacturing.order.view")) return;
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
  }, [canViewOrder, orderSearch, orderStatus, orderPagination.page, orderPagination.limit]);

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
    if (!allowed("bom.create")) return;
    setBomEditingId("");
    setBomForm(emptyBomForm());
    setBomOpen(true);
  };

  const openEditBom = async (id) => {
    if (!allowed("bom.update")) return;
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
    if (!allowed(bomEditingId ? "bom.update" : "bom.create")) return;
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
    if (!["activate", "archive", "delete"].includes(type) || !allowed(`bom.${type}`)) return;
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
    if (!allowed("order.create")) return;
    setOrderForm(emptyOrderForm());
    setOrderOpen(true);
  };

  const submitOrder = async () => {
    if (!allowed("order.create")) return;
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
    if (!hasPermission("manufacturing.order.view")) return;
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
    if (!allowed("order.release")) return;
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

  const openReplan = (row) => {
    if (!allowed("order.replan")) return;
    setDetailOpen(false);
    setReplanTarget(row);
    setReplanReason("");
    setReplanOpen(true);
  };

  const submitReplan = async () => {
    if (!allowed("order.replan")) return;
    try {
      setSaving(true);
      const result = await replanManufacturingMaterials(replanTarget.id, {
        reason: replanReason,
      });
      appToast.success("Remaining manufacturing materials replanned");
      if (detail?.id === result.order?.id) setDetail(result.order);
      setReplanOpen(false);
      setReplanTarget(null);
      setReplanReason("");
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to replan manufacturing materials"));
    } finally {
      setSaving(false);
    }
  };

  const openComplete = (row) => {
    if (!allowed("complete")) return;
    const remainingQuantity = Math.max(
      0,
      Number(row.plannedQuantity || 0) - Number(row.completedQuantity || 0)
    );
    setCompleteTarget(row);
    setCompleteForm({
      completedQuantity: String(remainingQuantity),
      outputBatchNo: row.outputBatchNo || `MFG-${row.orderNo}`,
      manufacturedDate: dateInputValue(row.manufacturedDate || new Date()),
      expiryDate: dateInputValue(row.expiryDate),
    });
    setCompleteOpen(true);
  };

  const submitComplete = async () => {
    if (!allowed("complete")) return;
    try {
      setSaving(true);
      const result = await completeManufacturingOrder(completeTarget.id, {
        completedQuantity: Number(completeForm.completedQuantity),
        outputBatchNo: completeForm.outputBatchNo,
        manufacturedDate: completeForm.manufacturedDate || undefined,
        expiryDate: completeForm.expiryDate || undefined,
      });
      const remaining = Number(result.order?.remainingQuantity || 0);
      appToast.success(
        result.order?.status === "COMPLETED"
          ? "Manufacturing completed and stock posted"
          : `Partial production posted. ${remaining} unit${remaining === 1 ? "" : "s"} remaining`
      );
      setCompleteOpen(false);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to complete manufacturing order"));
    } finally {
      setSaving(false);
    }
  };

  const openReverse = (order, completion) => {
    if (!allowed("reverse")) return;
    setReverseTarget({ order, completion });
    setReverseReason("");
    setReverseOpen(true);
  };

  const submitReverse = async () => {
    if (!allowed("reverse")) return;
    try {
      setSaving(true);
      const result = await reverseManufacturingCompletion(
        reverseTarget.order.id,
        reverseTarget.completion.id,
        { reason: reverseReason }
      );
      appToast.success("Manufacturing production run reversed");
      setDetail(result.order);
      setReverseOpen(false);
      setReverseTarget(null);
      setReverseReason("");
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to reverse manufacturing run"));
    } finally {
      setSaving(false);
    }
  };

  const submitCancel = async () => {
    if (!allowed("order.cancel")) return;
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
    if (!allowed("order.delete")) return;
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
    if (!allowed("order.export")) return;
    try {
      setActionLoading(`export:${row.id}:${format}`);
      const owner = getStoredUser();
      const response = await exportManufacturingOrder(row.id, format);
      const current = getStoredUser();
      if (!owner?.id || current?.id !== owner.id || current?.companyId !== owner.companyId || !allowed("order.export")) return;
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

  const completeRemaining = completeTarget
    ? Math.max(
        0,
        Number(completeTarget.plannedQuantity || 0) -
          Number(completeTarget.completedQuantity || 0)
      )
    : 0;
  const completeQuantity = Number(completeForm.completedQuantity || 0);
  const completeInvalid =
    !Number.isInteger(completeQuantity) ||
    completeQuantity <= 0 ||
    completeQuantity > completeRemaining ||
    !completeForm.outputBatchNo.trim();

  return (
    <div className="space-y-4">
      <ProductsDate />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <ProductHeader
          title="BOM & Manufacturing"
          breadcrumbs={[
            { label: "Dashboard" },
            { label: "BOM & Manufacturing", active: true },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-md border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:bg-slate-800"
            onClick={() => setRefreshVersion((value) => value + 1)}
            title="Refresh"
            aria-label="Refresh manufacturing"
          >
            <RefreshCw className="h-5 w-5 text-slate-700 dark:text-slate-300" />
          </Button>

          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-md border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:bg-slate-800"
            onClick={() => setSummaryVisible((visible) => !visible)}
            title={summaryVisible ? "Hide summary" : "Show summary"}
            aria-label={summaryVisible ? "Hide summary" : "Show summary"}
            aria-expanded={summaryVisible}
          >
            {summaryVisible ? (
              <ChevronUp className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            ) : (
              <ChevronDown className="h-5 w-5 text-slate-700 dark:text-slate-300" />
            )}
          </Button>

          {tab === "boms" && canBomCreate ? (
            <Button
              size="sm"
              className="h-10 rounded-md bg-[#0b5ed7] px-4 font-semibold text-white hover:bg-[#0a58ca]"
              onClick={openNewBom}
            >
              <Plus className="mr-2 h-4 w-4" /> New BOM
            </Button>
          ) : null}
          {tab === "orders" && canOrderCreate ? (
            <Button
              size="sm"
              className="h-10 rounded-md bg-[#0b5ed7] px-4 font-semibold text-white hover:bg-[#0a58ca]"
              onClick={openNewOrder}
            >
              <Plus className="mr-2 h-4 w-4" /> New Order
            </Button>
          ) : null}
        </div>
      </div>

      {summaryVisible ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {canViewBom ? <SummaryCard label="Active BOMs" value={bomSummary.ACTIVE || 0} helper="Current production recipes" icon={Boxes} /> : null}
          {canViewOrder ? <SummaryCard label="Released Orders" value={orderSummary.RELEASED || 0} helper="Materials allocated, waiting to post" icon={Play} /> : null}
          {canViewOrder ? <SummaryCard label="Posted Units" value={orderSummary.completedUnits || 0} helper="Partial and completed output" icon={PackageCheck} /> : null}
          {canViewOrder ? <SummaryCard label="Material Cost" value={formatMoney(orderSummary.materialCost)} helper="Posted manufacturing value" icon={Factory} /> : null}
        </div>
      ) : null}

      <Tabs value={tab} onValueChange={setTab}>
        <TabsList className="border bg-white dark:border-slate-700 dark:bg-slate-900">
          {canViewOrder ? <TabsTrigger value="orders">Manufacturing Orders</TabsTrigger> : null}
          {canViewBom ? <TabsTrigger value="boms">Bills of Material</TabsTrigger> : null}
        </TabsList>

        {canViewBom ? <TabsContent value="boms" className="mt-3 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-900">
            <div className="relative min-w-[260px] flex-1">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={bomSearch}
                onChange={(event) => {
                  setBomSearch(event.target.value);
                  setBomPagination((previous) => ({ ...previous, page: 1 }));
                }}
                placeholder="Search BOM, finished product or SKU"
                className="max-w-xl pl-8 dark:bg-slate-950"
              />
            </div>
            <Select
              value={bomStatus}
              onValueChange={(value) => {
                setBomStatus(value);
                setBomPagination((previous) => ({ ...previous, page: 1 }));
              }}
            >
              <SelectTrigger className="w-44 dark:bg-slate-950">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {BOM_STATUSES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item === "ALL" ? "All Status" : formatStatus(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-200 dark:bg-slate-800">
                  <TableHead>Code</TableHead>
                  <TableHead>Finished Product</TableHead>
                  <TableHead>Version</TableHead>
                  <TableHead>Yield</TableHead>
                  <TableHead>Components</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-16 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {bomLoading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center">
                      <div className="inline-flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading bills of material...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : bomRows.length ? (
                  bomRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="font-medium">{row.code}</div>
                        <div className="text-xs text-muted-foreground">{row.name}</div>
                      </TableCell>
                      <TableCell>
                        <div>{row.finishedProduct?.name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{row.finishedProduct?.sku || ""}</div>
                      </TableCell>
                      <TableCell>v{row.version}</TableCell>
                      <TableCell>{row.yieldQuantity}</TableCell>
                      <TableCell>{row.items?.length || 0}</TableCell>
                      <TableCell>
                        <StatusBadge status={row.status} />
                        {["RELEASED", "IN_PROGRESS"].includes(row.status) ? (
                          <div className={`mt-1 text-xs ${row.materialPlan?.needsReplan ? "font-medium text-amber-700" : "text-emerald-700"}`}>
                            {row.materialPlan?.needsReplan
                              ? "Material shortage"
                              : `Plan v${row.materialPlan?.revision || 1} ready`}
                          </div>
                        ) : null}
                      </TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Actions for ${row.code}`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-44">
                            {canBomUpdate && row.status === "DRAFT" ? (
                              <DropdownMenuItem
                                forceVisible
                                disabled={actionLoading === `bom-edit:${row.id}`}
                                onClick={() => openEditBom(row.id)}
                              >
                                <FilePenLine className="h-4 w-4" /> Edit
                              </DropdownMenuItem>
                            ) : null}
                            {canBomActivate && ["DRAFT", "INACTIVE"].includes(row.status) ? (
                              <DropdownMenuItem
                                forceVisible
                                onClick={() => runBomAction("activate", row)}
                              >
                                <CheckCircle2 className="h-4 w-4" /> Activate
                              </DropdownMenuItem>
                            ) : null}
                            {canBomArchive && row.status !== "ARCHIVED" ? (
                              <DropdownMenuItem
                                forceVisible
                                onClick={() => runBomAction("archive", row)}
                              >
                                <Archive className="h-4 w-4" /> Archive
                              </DropdownMenuItem>
                            ) : null}
                            {canBomDelete && row.status === "DRAFT" ? (
                              <DropdownMenuItem
                                forceVisible
                                variant="destructive"
                                onClick={() => runBomAction("delete", row)}
                              >
                                <Trash2 className="h-4 w-4" /> Delete
                              </DropdownMenuItem>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                      No BOM revisions found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <Pagination pagination={bomPagination} setPagination={setBomPagination} />
        </TabsContent> : null}

        {canViewOrder ? <TabsContent value="orders" className="mt-3 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-900">
            <div className="relative min-w-[260px] flex-1">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={orderSearch}
                onChange={(event) => {
                  setOrderSearch(event.target.value);
                  setOrderPagination((previous) => ({ ...previous, page: 1 }));
                }}
                placeholder="Search order, BOM, batch, product or SKU"
                className="max-w-xl pl-8 dark:bg-slate-950"
              />
            </div>
            <Select
              value={orderStatus}
              onValueChange={(value) => {
                setOrderStatus(value);
                setOrderPagination((previous) => ({ ...previous, page: 1 }));
              }}
            >
              <SelectTrigger className="w-44 dark:bg-slate-950">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ORDER_STATUSES.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item === "ALL" ? "All Status" : formatStatus(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow className="bg-slate-200 dark:bg-slate-800">
                  <TableHead>Order</TableHead>
                  <TableHead>Finished Product</TableHead>
                  <TableHead>BOM</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead>Plan / Done</TableHead>
                  <TableHead className="text-right">Cost</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="w-16 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orderLoading ? (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center">
                      <div className="inline-flex items-center gap-2 text-muted-foreground">
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Loading manufacturing orders...
                      </div>
                    </TableCell>
                  </TableRow>
                ) : orderRows.length ? (
                  orderRows.map((row) => (
                    <TableRow key={row.id}>
                      <TableCell>
                        <div className="font-medium">{row.orderNo}</div>
                        <div className="text-xs text-muted-foreground">{formatDate(row.createdAt)}</div>
                      </TableCell>
                      <TableCell>
                        <div>{row.finishedProduct?.name || "—"}</div>
                        <div className="text-xs text-muted-foreground">{row.outputBatchNo || "Batch pending"}</div>
                      </TableCell>
                      <TableCell>{row.bom?.code} v{row.bom?.version}</TableCell>
                      <TableCell>{row.warehouse?.name || row.store?.name || "—"}</TableCell>
                      <TableCell>{row.plannedQuantity} / {row.completedQuantity}</TableCell>
                      <TableCell className="text-right">{formatMoney(row.totalMaterialCost)}</TableCell>
                      <TableCell><StatusBadge status={row.status} /></TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-8 w-8"
                              aria-label={`Actions for ${row.orderNo}`}
                            >
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48">
                            <DropdownMenuItem forceVisible onClick={() => openDetail(row.id)}>
                              <Eye className="h-4 w-4" /> View
                            </DropdownMenuItem>
                            {canOrderExport ? <DropdownMenuItem forceVisible onClick={() => runExport(row, "xlsx")}>
                              <Download className="h-4 w-4" /> Export XLSX
                            </DropdownMenuItem> : null}
                            {canOrderRelease && row.status === "DRAFT" ? (
                              <DropdownMenuItem
                                forceVisible
                                disabled={actionLoading === `release:${row.id}`}
                                onClick={() => runRelease(row)}
                              >
                                <Play className="h-4 w-4" /> Release Order
                              </DropdownMenuItem>
                            ) : null}
                            {canOrderReplan && ["RELEASED", "IN_PROGRESS"].includes(row.status) ? (
                              <DropdownMenuItem forceVisible onClick={() => openReplan(row)}>
                                <Shuffle className="h-4 w-4" /> Replan Materials
                              </DropdownMenuItem>
                            ) : null}
                            {canComplete && ["RELEASED", "IN_PROGRESS"].includes(row.status) ? (
                              <DropdownMenuItem forceVisible onClick={() => openComplete(row)}>
                                <PackageCheck className="h-4 w-4" /> Post Production
                              </DropdownMenuItem>
                            ) : null}
                            {canOrderCancel && ["DRAFT", "RELEASED"].includes(row.status) ? (
                              <DropdownMenuItem
                                forceVisible
                                onClick={() => {
                                  if (!allowed("order.cancel")) return;
                                  setCancelTarget(row);
                                  setCancelNote("");
                                  setCancelOpen(true);
                                }}
                              >
                                <XCircle className="h-4 w-4" /> Cancel Order
                              </DropdownMenuItem>
                            ) : null}
                            {canOrderDelete && row.status === "DRAFT" ? (
                              <DropdownMenuItem
                                forceVisible
                                variant="destructive"
                                onClick={() => runDeleteOrder(row)}
                              >
                                <Trash2 className="h-4 w-4" /> Delete
                              </DropdownMenuItem>
                            ) : null}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={8} className="h-24 text-center text-muted-foreground">
                      No manufacturing orders found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          <Pagination pagination={orderPagination} setPagination={setOrderPagination} />
        </TabsContent> : null}
      </Tabs>
      <Footer />

      <BomDialog open={bomOpen && (bomEditingId ? canBomUpdate : canBomCreate)} setOpen={setBomOpen} form={bomForm} setForm={setBomForm} products={options.products || []} productMap={productMap} editing={Boolean(bomEditingId)} saving={saving} submit={submitBom} />
      <OrderDialog open={orderOpen && canOrderCreate} setOpen={setOrderOpen} form={orderForm} setForm={setOrderForm} options={options} saving={saving} submit={submitOrder} />

      <Dialog open={detailOpen && canViewOrder} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
          <DialogHeader><DialogTitle>Manufacturing Order Details</DialogTitle><DialogDescription>Exact planned/consumed batches, output and lifecycle history.</DialogDescription></DialogHeader>
          {detailLoading ? <Loader2 className="mx-auto my-16 h-6 w-6 animate-spin" /> : detail ? <OrderDetail order={detail} canReverse={canReverse} canReplan={canOrderReplan} busy={saving} onReverse={openReverse} onReplan={openReplan} /> : null}
        </DialogContent>
      </Dialog>

      <Dialog open={completeOpen && canComplete} onOpenChange={(open) => !saving && setCompleteOpen(open)}>
        <DialogContent className="max-w-xl">
          <DialogHeader><DialogTitle>Post Manufacturing Output</DialogTitle><DialogDescription>Post some or all remaining units. Material consumption, stock movements, cost and accounting are committed atomically for this run.</DialogDescription></DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-md border bg-slate-50 p-3 text-center text-sm dark:bg-slate-900">
              <div><div className="text-xs text-muted-foreground">Planned</div><div className="font-semibold">{completeTarget?.plannedQuantity || 0}</div></div>
              <div><div className="text-xs text-muted-foreground">Posted</div><div className="font-semibold">{completeTarget?.completedQuantity || 0}</div></div>
              <div><div className="text-xs text-muted-foreground">Remaining</div><div className="font-semibold">{completeRemaining}</div></div>
            </div>
            <div className="space-y-2"><Label>Output Quantity This Run *</Label><Input type="number" min="1" max={completeRemaining} value={completeForm.completedQuantity} onChange={(event) => setCompleteForm((p) => ({ ...p, completedQuantity: event.target.value }))} /><p className="text-xs text-muted-foreground">Maximum {completeRemaining} units. Posting fewer units keeps the order in progress.</p></div>
            <div className="space-y-2"><Label>Output Batch No *</Label><Input disabled={Number(completeTarget?.completedQuantity || 0) > 0} value={completeForm.outputBatchNo} onChange={(event) => setCompleteForm((p) => ({ ...p, outputBatchNo: event.target.value }))} /></div>
            <div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label>Manufactured Date</Label><Input disabled={Number(completeTarget?.completedQuantity || 0) > 0} type="date" value={completeForm.manufacturedDate} onChange={(event) => setCompleteForm((p) => ({ ...p, manufacturedDate: event.target.value }))} /></div><div className="space-y-2"><Label>Expiry Date</Label><Input disabled={Number(completeTarget?.completedQuantity || 0) > 0} type="date" value={completeForm.expiryDate} onChange={(event) => setCompleteForm((p) => ({ ...p, expiryDate: event.target.value }))} /></div></div>
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setCompleteOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submitComplete} disabled={saving || completeInvalid}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PackageCheck className="mr-2 h-4 w-4" />}Post {completeQuantity > 0 ? completeQuantity : ""} Unit{completeQuantity === 1 ? "" : "s"}</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={replanOpen && canOrderReplan} onOpenChange={(open) => !saving && setReplanOpen(open)}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Replan Remaining Materials</DialogTitle>
            <DialogDescription>
              Consumed material history stays unchanged. The remaining full-order requirement will be reassigned to currently available FEFO/FIFO batches without changing stock.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="rounded-md border bg-slate-50 p-3 text-sm dark:bg-slate-900">
              <div className="flex items-center justify-between gap-3">
                <span className="font-medium">{replanTarget?.orderNo || "Manufacturing order"}</span>
                <Badge variant="outline">Plan v{replanTarget?.materialPlan?.revision || 1}</Badge>
              </div>
              {(replanTarget?.materialPlan?.shortages || []).length ? (
                <div className="mt-3 space-y-1 text-amber-700">
                  {replanTarget.materialPlan.shortages.map((shortage) => (
                    <div key={shortage.componentProductId}>
                      {shortage.componentName}: short by {shortage.shortageQuantity} unit{shortage.shortageQuantity === 1 ? "" : "s"}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-2 text-muted-foreground">Current allocations will be refreshed using live batch availability.</p>
              )}
            </div>
            <div className="space-y-2">
              <Label>Replan Reason *</Label>
              <Textarea
                value={replanReason}
                onChange={(event) => setReplanReason(event.target.value)}
                placeholder="Example: allocated batch was used by another stock operation"
                minLength={3}
                maxLength={2000}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReplanOpen(false)} disabled={saving}>Back</Button>
            <Button onClick={submitReplan} disabled={saving || replanReason.trim().length < 3}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Shuffle className="mr-2 h-4 w-4" />}
              Replan Materials
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={reverseOpen && canReverse} onOpenChange={(open) => !saving && setReverseOpen(open)}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Reverse Production Run</DialogTitle>
            <DialogDescription>
              This posts a new audit trail; it does not delete the original run. Reversal is allowed only for the latest recorded run while its output and component batches remain unchanged.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid grid-cols-3 gap-2 rounded-md border bg-slate-50 p-3 text-center text-sm dark:bg-slate-900">
              <div><div className="text-xs text-muted-foreground">Run</div><div className="font-semibold">#{reverseTarget?.completion?.sequence || "—"}</div></div>
              <div><div className="text-xs text-muted-foreground">Output</div><div className="font-semibold">{reverseTarget?.completion?.quantity || 0}</div></div>
              <div><div className="text-xs text-muted-foreground">Material Cost</div><div className="font-semibold">{formatMoney(reverseTarget?.completion?.materialCost)}</div></div>
            </div>
            <div className="space-y-2">
              <Label>Reversal Reason *</Label>
              <Textarea
                value={reverseReason}
                onChange={(event) => setReverseReason(event.target.value)}
                placeholder="Explain why this production run must be corrected"
                maxLength={2000}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setReverseOpen(false)} disabled={saving}>Back</Button>
            <Button variant="destructive" onClick={submitReverse} disabled={saving || !reverseReason.trim()}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RotateCcw className="mr-2 h-4 w-4" />}
              Reverse Latest Run
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen && canOrderCancel} onOpenChange={(open) => !saving && setCancelOpen(open)}>
        <DialogContent><DialogHeader><DialogTitle>Cancel Manufacturing Order</DialogTitle><DialogDescription>Draft or released orders can be cancelled before inventory is posted.</DialogDescription></DialogHeader><div className="space-y-2"><Label>Cancellation Note *</Label><Textarea value={cancelNote} onChange={(event) => setCancelNote(event.target.value)} /></div><DialogFooter><Button variant="outline" onClick={() => setCancelOpen(false)} disabled={saving}>Back</Button><Button variant="destructive" onClick={submitCancel} disabled={saving || !cancelNote.trim()}>Cancel Order</Button></DialogFooter></DialogContent>
      </Dialog>
    </div>
  );
}

function getPageItems(currentPage, totalPages) {
  if (totalPages <= 5) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const items = [1];
  if (currentPage > 3) items.push("start-ellipsis");

  for (
    let page = Math.max(2, currentPage - 1);
    page <= Math.min(totalPages - 1, currentPage + 1);
    page += 1
  ) {
    items.push(page);
  }

  if (currentPage < totalPages - 2) items.push("end-ellipsis");
  items.push(totalPages);
  return items;
}

function Pagination({ pagination, setPagination }) {
  const currentPage = Math.max(1, Number(pagination.page || 1));
  const totalPages = Math.max(1, Number(pagination.totalPages || 1));
  const pageItems = getPageItems(currentPage, totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center text-sm text-muted-foreground">
        <span>Rows per page:</span>
        <Select
          value={String(pagination.limit || 10)}
          onValueChange={(value) =>
            setPagination((previous) => ({
              ...previous,
              page: 1,
              limit: Number(value),
            }))
          }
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
        <span className="ml-3">{pagination.total || 0} total</span>
      </div>

      <div className="flex items-center gap-1">
        <Button
          variant="ghost"
          size="sm"
          disabled={currentPage <= 1}
          onClick={() =>
            setPagination((previous) => ({
              ...previous,
              page: Math.max(1, previous.page - 1),
            }))
          }
        >
          Prev
        </Button>

        {pageItems.map((item) =>
          typeof item === "number" ? (
            <Button
              key={item}
              size="sm"
              className={
                item === currentPage
                  ? "bg-blue-600 text-white hover:bg-blue-700"
                  : "bg-white text-slate-800 hover:bg-slate-100 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
              }
              onClick={() =>
                setPagination((previous) => ({ ...previous, page: item }))
              }
            >
              {item}
            </Button>
          ) : (
            <Button key={item} variant="ghost" size="sm" disabled>
              ...
            </Button>
          )
        )}

        <Button
          variant="ghost"
          size="sm"
          disabled={currentPage >= totalPages}
          onClick={() =>
            setPagination((previous) => ({
              ...previous,
              page: Math.min(totalPages, previous.page + 1),
            }))
          }
        >
          Next
        </Button>
      </div>
    </div>
  );
}

function BomDialog({ open, setOpen, form, setForm, products, productMap, editing, saving, submit }) {
  const updateItem = (key, field, value) => setForm((previous) => ({ ...previous, items: previous.items.map((item) => item.key === key ? { ...item, [field]: value } : item) }));
  return <Dialog open={open} onOpenChange={(value) => !saving && setOpen(value)}><DialogContent className="max-h-[92vh] max-w-5xl overflow-y-auto"><DialogHeader><DialogTitle>{editing ? "Edit Draft BOM" : "New Bill of Material"}</DialogTitle><DialogDescription>Activated revisions are immutable. Create a new version for later recipe changes.</DialogDescription></DialogHeader><div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4"><div className="space-y-2"><Label>BOM Code *</Label><Input value={form.code} onChange={(event) => setForm((p) => ({ ...p, code: event.target.value }))} placeholder="Auto generated when blank" /></div><div className="space-y-2"><Label>Version *</Label><Input type="number" min="1" value={form.version} onChange={(event) => setForm((p) => ({ ...p, version: event.target.value }))} /></div><div className="space-y-2 md:col-span-2"><Label>BOM Name *</Label><Input value={form.name} onChange={(event) => setForm((p) => ({ ...p, name: event.target.value }))} /></div><div className="space-y-2 md:col-span-2"><Label>Finished Product *</Label><Select value={form.finishedProductId} onValueChange={(value) => setForm((p) => ({ ...p, finishedProductId: value, items: p.items.map((item) => item.componentProductId === value ? { ...item, componentProductId: "" } : item) }))}><SelectTrigger><SelectValue placeholder="Select finished product" /></SelectTrigger><SelectContent>{products.map((product) => <SelectItem key={product.id} value={product.id}>{product.name} — {product.sku}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Yield Quantity *</Label><Input type="number" min="1" value={form.yieldQuantity} onChange={(event) => setForm((p) => ({ ...p, yieldQuantity: event.target.value }))} /></div><div className="space-y-2"><Label>Finished Product Cost</Label><Input disabled value={formatMoney(productMap.get(form.finishedProductId)?.costPrice)} /></div><div className="space-y-2 md:col-span-2 xl:col-span-4"><Label>Notes</Label><Textarea value={form.notes} onChange={(event) => setForm((p) => ({ ...p, notes: event.target.value }))} /></div></div><div className="space-y-3"><div className="flex items-center justify-between"><div><h3 className="font-medium">Components</h3><p className="text-xs text-muted-foreground">Required quantity is scaled by order output and wastage.</p></div><Button type="button" variant="outline" onClick={() => setForm((p) => ({ ...p, items: [...p.items, componentRow()] }))}><Plus className="mr-2 h-4 w-4" /> Add Component</Button></div>{form.items.map((item, index) => <div key={item.key} className="grid gap-3 rounded-md border p-3 md:grid-cols-[1fr_140px_140px_1fr_auto]"><div className="space-y-2"><Label>Component {index + 1} *</Label><Select value={item.componentProductId} onValueChange={(value) => updateItem(item.key, "componentProductId", value)}><SelectTrigger><SelectValue placeholder="Select component" /></SelectTrigger><SelectContent>{products.filter((product) => product.id !== form.finishedProductId).map((product) => <SelectItem key={product.id} value={product.id}>{product.name} — {product.sku} ({product.quantity})</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label>Quantity *</Label><Input type="number" min="1" value={item.quantity} onChange={(event) => updateItem(item.key, "quantity", event.target.value)} /></div><div className="space-y-2"><Label>Wastage %</Label><Input type="number" min="0" max="100" step="0.01" value={item.wastagePercent} onChange={(event) => updateItem(item.key, "wastagePercent", event.target.value)} /></div><div className="space-y-2"><Label>Note</Label><Input value={item.note} onChange={(event) => updateItem(item.key, "note", event.target.value)} /></div><div className="flex items-end"><Button type="button" size="icon" variant="ghost" disabled={form.items.length === 1} onClick={() => setForm((p) => ({ ...p, items: p.items.filter((row) => row.key !== item.key) }))}><Trash2 className="h-4 w-4 text-red-600" /></Button></div></div>)}</div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submit} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}{editing ? "Save Draft" : "Create Draft"}</Button></DialogFooter></DialogContent></Dialog>;
}

function OrderDialog({ open, setOpen, form, setForm, options, saving, submit }) {
  const selectedBom = (options.boms || []).find((bom) => bom.id === form.bomId);
  return <Dialog open={open} onOpenChange={(value) => !saving && setOpen(value)}><DialogContent className="max-h-[92vh] max-w-3xl overflow-y-auto"><DialogHeader><DialogTitle>New Manufacturing Order</DialogTitle><DialogDescription>Release will plan exact FEFO/FIFO batches. Completion will revalidate and post stock atomically.</DialogDescription></DialogHeader><div className="grid gap-4 md:grid-cols-2"><div className="space-y-2 md:col-span-2"><Label>Active BOM *</Label><Select value={form.bomId} onValueChange={(value) => setForm((p) => ({ ...p, bomId: value }))}><SelectTrigger><SelectValue placeholder="Select active BOM" /></SelectTrigger><SelectContent>{(options.boms || []).map((bom) => <SelectItem key={bom.id} value={bom.id}>{bom.code} v{bom.version} — {bom.finishedProduct?.name}</SelectItem>)}</SelectContent></Select>{selectedBom ? <p className="text-xs text-muted-foreground">Yield {selectedBom.yieldQuantity}; {selectedBom.componentCount ?? selectedBom.items?.length ?? 0} components</p> : null}</div><div className="space-y-2"><Label>Order No</Label><Input value={form.orderNo} onChange={(event) => setForm((p) => ({ ...p, orderNo: event.target.value }))} placeholder="Auto generated when blank" /></div><div className="space-y-2"><Label>Planned Output *</Label><Input type="number" min="1" value={form.plannedQuantity} onChange={(event) => setForm((p) => ({ ...p, plannedQuantity: event.target.value }))} /></div><div className="space-y-2"><Label>Location Type *</Label><Select value={form.locationType} onValueChange={(value) => setForm((p) => ({ ...p, locationType: value, warehouseId: "", storeId: "" }))}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="warehouse">Warehouse</SelectItem><SelectItem value="store">Store</SelectItem></SelectContent></Select></div><div className="space-y-2"><Label>{form.locationType === "warehouse" ? "Warehouse" : "Store"} *</Label>{form.locationType === "warehouse" ? <Select value={form.warehouseId} onValueChange={(value) => setForm((p) => ({ ...p, warehouseId: value }))}><SelectTrigger><SelectValue placeholder="Select warehouse" /></SelectTrigger><SelectContent>{(options.warehouses || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select> : <Select value={form.storeId} onValueChange={(value) => setForm((p) => ({ ...p, storeId: value }))}><SelectTrigger><SelectValue placeholder="Select store" /></SelectTrigger><SelectContent>{(options.stores || []).map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>}</div><div className="space-y-2 md:col-span-2"><Label>Output Batch No</Label><Input value={form.outputBatchNo} onChange={(event) => setForm((p) => ({ ...p, outputBatchNo: event.target.value }))} placeholder="Defaults to MFG-{order number}" /></div><div className="space-y-2"><Label>Manufactured Date</Label><Input type="date" value={form.manufacturedDate} onChange={(event) => setForm((p) => ({ ...p, manufacturedDate: event.target.value }))} /></div><div className="space-y-2"><Label>Expiry Date</Label><Input type="date" value={form.expiryDate} onChange={(event) => setForm((p) => ({ ...p, expiryDate: event.target.value }))} /></div><div className="space-y-2 md:col-span-2"><Label>Notes</Label><Textarea value={form.notes} onChange={(event) => setForm((p) => ({ ...p, notes: event.target.value }))} /></div></div><DialogFooter><Button variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button><Button onClick={submit} disabled={saving}>{saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}Create Order</Button></DialogFooter></DialogContent></Dialog>;
}

function OrderDetail({ order, canReverse, canReplan, busy, onReverse, onReplan }) {
  const latestCompletionId = (order.completions || []).reduce(
    (latest, completion) =>
      !latest || Number(completion.sequence || 0) > Number(latest.sequence || 0)
        ? completion
        : latest,
    null
  )?.id;

  return (
    <div className="space-y-5">
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        <Info label="Order" value={order.orderNo} />
        <Info label="Status" value={<StatusBadge status={order.status} />} />
        <Info label="Finished Product" value={order.finishedProduct?.name} />
        <Info label="Location" value={order.warehouse?.name || order.store?.name} />
        <Info label="BOM" value={`${order.bom?.code || ""} v${order.bom?.version || ""}`} />
        <Info label="Plan / Posted" value={`${order.plannedQuantity} / ${order.completedQuantity}`} />
        <Info label="Remaining" value={order.remainingQuantity} />
        <Info label="Material Cost" value={formatMoney(order.totalMaterialCost)} />
      </div>

      {["RELEASED", "IN_PROGRESS"].includes(order.status) ? (
        <div className={`rounded-md border p-4 ${order.materialPlan?.needsReplan ? "border-amber-300 bg-amber-50 dark:bg-amber-950/20" : "border-emerald-300 bg-emerald-50 dark:bg-emerald-950/20"}`}>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-medium">Material Plan v{order.materialPlan?.revision || 1}</h3>
                <Badge variant="outline" className={order.materialPlan?.needsReplan ? "border-amber-300 text-amber-700" : "border-emerald-300 text-emerald-700"}>
                  {order.materialPlan?.needsReplan ? "Shortage detected" : "Ready"}
                </Badge>
              </div>
              <p className="mt-1 text-sm text-muted-foreground">
                {order.materialPlan?.activeLineCount || 0} current batch lines; {order.materialPlan?.historicalLineCount || 0} historical lines preserved.
              </p>
              {(order.materialPlan?.shortages || []).length ? (
                <div className="mt-2 space-y-1 text-sm text-amber-800 dark:text-amber-300">
                  {order.materialPlan.shortages.map((shortage) => (
                    <div key={shortage.componentProductId}>
                      {shortage.componentName}: {shortage.shortageQuantity} unit{shortage.shortageQuantity === 1 ? "" : "s"} unavailable for the remaining plan
                    </div>
                  ))}
                </div>
              ) : null}
            </div>
            {canReplan ? (
              <Button variant="outline" disabled={busy} onClick={() => onReplan(order)}>
                <Shuffle className="mr-2 h-4 w-4" /> Replan Materials
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}

      <div>
        <h3 className="mb-2 font-medium">Material Batches</h3>
        <div className="overflow-x-auto rounded-md border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Component</TableHead>
                <TableHead>Batch</TableHead>
                <TableHead>Plan</TableHead>
                <TableHead>Planned</TableHead>
                <TableHead>Consumed</TableHead>
                <TableHead>Available</TableHead>
                <TableHead className="text-right">Unit Cost</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {(order.materials || []).length ? (
                order.materials.map((row) => (
                  <TableRow key={row.id} className={row.isActiveAllocation ? "" : "opacity-60"}>
                    <TableCell>{row.componentProduct?.name}</TableCell>
                    <TableCell>{row.productBatch?.batchNo}</TableCell>
                    <TableCell>
                      <Badge variant="outline" className={row.isActiveAllocation ? "border-blue-200 bg-blue-50 text-blue-700" : "border-slate-200 bg-slate-100 text-slate-600"}>
                        {row.isActiveAllocation ? `Current v${row.allocationRevision}` : "Historical"}
                      </Badge>
                    </TableCell>
                    <TableCell>{row.plannedQuantity}</TableCell>
                    <TableCell>{row.consumedQuantity}</TableCell>
                    <TableCell>{row.productBatch?.quantity ?? "—"}</TableCell>
                    <TableCell className="text-right">{formatMoney(row.unitCost)}</TableCell>
                    <TableCell className="text-right">{formatMoney(row.totalCost)}</TableCell>
                  </TableRow>
                ))
              ) : (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground">
                    Release the order to allocate material batches.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      {(order.materialReplans || []).length ? (
        <div>
          <h3 className="mb-2 font-medium">Material Replan History</h3>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Revision</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Reason</TableHead>
                  <TableHead>Current Lines</TableHead>
                  <TableHead>Replanned By</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.materialReplans.map((replan) => (
                  <TableRow key={replan.id}>
                    <TableCell>v{Number(replan.sequence || 0) + 1}</TableCell>
                    <TableCell>{formatDate(replan.createdAt)}</TableCell>
                    <TableCell className="max-w-96" title={replan.reason}>{replan.reason}</TableCell>
                    <TableCell>{(replan.afterPlan || []).filter((row) => row.isActiveAllocation).length}</TableCell>
                    <TableCell>{replan.createdBy?.fullName || "System"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}

      {(order.completions || []).length ? (
        <div>
          <h3 className="mb-2 font-medium">Production Runs</h3>
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Run</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Output</TableHead>
                  <TableHead>Batch</TableHead>
                  <TableHead className="text-right">Material Cost</TableHead>
                  <TableHead>Status After</TableHead>
                  <TableHead>Posted By</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {order.completions.map((completion) => (
                  <TableRow key={completion.id}>
                    <TableCell>#{completion.sequence}</TableCell>
                    <TableCell>{formatDate(completion.completedAt)}</TableCell>
                    <TableCell>{completion.quantity}</TableCell>
                    <TableCell>{completion.outputBatchNo}</TableCell>
                    <TableCell className="text-right">{formatMoney(completion.materialCost)}</TableCell>
                    <TableCell>
                      {completion.reversedAt ? (
                        <div>
                          <Badge variant="outline" className="border-red-200 bg-red-100 text-red-700">Reversed</Badge>
                          <div className="mt-1 max-w-56 text-xs text-muted-foreground" title={completion.reversalReason || ""}>{completion.reversalReason}</div>
                        </div>
                      ) : (
                        <StatusBadge status={completion.statusAfter} />
                      )}
                    </TableCell>
                    <TableCell>{completion.completedBy?.fullName || "System"}</TableCell>
                    <TableCell className="text-right">
                      {canReverse && completion.id === latestCompletionId && !completion.reversedAt ? (
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={busy}
                          onClick={() => onReverse(order, completion)}
                        >
                          <RotateCcw className="mr-2 h-4 w-4" /> Reverse
                        </Button>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </div>
      ) : null}

      {order.output ? (
        <div>
          <h3 className="mb-2 font-medium">Cumulative Output</h3>
          <div className="rounded-md border p-3 text-sm">
            {order.output.product?.name} — batch {order.output.productBatch?.batchNo} — {order.output.quantity} units at {formatMoney(order.output.unitCost)}
          </div>
        </div>
      ) : null}

      <div>
        <h3 className="mb-2 font-medium">Lifecycle</h3>
        <div className="space-y-2">
          {(order.events || []).map((event) => (
            <div key={event.id} className="flex items-center justify-between rounded-md border p-3 text-sm">
              <div>
                <span className="font-medium">{formatStatus(event.action)}</span>
                {event.note ? <span className="text-muted-foreground"> — {event.note}</span> : null}
              </div>
              <div className="text-xs text-muted-foreground">
                {event.actor?.fullName || "System"} · {formatDate(event.createdAt)}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Info({ label, value }) {
  return <div className="rounded-md border p-3"><div className="text-xs text-muted-foreground">{label}</div><div className="mt-1 font-medium">{value || "—"}</div></div>;
}
