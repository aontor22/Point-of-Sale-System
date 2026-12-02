import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Calculator,
  ChevronDown,
  ChevronUp,
  CircleDollarSign,
  Download,
  Eye,
  FilePenLine,
  Loader2,
  MoreHorizontal,
  PackageCheck,
  Plus,
  RefreshCw,
  Search,
  Send,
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
import { Textarea } from "@/components/ui/textarea";
import { hasPermission } from "@/utils/permissions";
import {
  cancelLandedCost,
  createLandedCost,
  deleteLandedCost,
  exportLandedCost,
  getLandedCost,
  getLandedCostOptions,
  getLandedCosts,
  postLandedCost,
  updateLandedCost,
} from "@/services/landedCostService";

const STATUS_OPTIONS = ["ALL", "DRAFT", "POSTED", "CANCELLED"];
const CHARGE_TYPES = [
  "FREIGHT",
  "CUSTOMS",
  "INSURANCE",
  "TRANSPORT",
  "HANDLING",
  "OTHER",
];
const METHODS = ["BY_QUANTITY", "BY_VALUE", "MANUAL"];
const PAYMENT_METHODS = [
  "CASH",
  "CARD",
  "SCAN",
  "DEPOSIT",
  "CHEQUE",
  "BANK",
  "BKASH",
  "NAGAD",
  "ROCKET",
  "PAYPAL",
  "STRIPE",
];

const STATUS_CLASS = {
  DRAFT: "border-amber-200 bg-amber-100 text-amber-700",
  POSTED: "border-emerald-200 bg-emerald-100 text-emerald-700",
  CANCELLED: "border-red-200 bg-red-100 text-red-700",
};

const money = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
const toCents = (value) => Math.round(money(value) * 100);
const fromCents = (value) => money(Number(value || 0) / 100);
const formatMoney = (value) =>
  `BDT ${new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(Number(value || 0))}`;
const formatNumber = (value, digits = 2) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: digits }).format(
    Number(value || 0)
  );
const formatStatus = (value) =>
  String(value || "")
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(date);
};
const dateInputValue = (value = new Date()) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
};
const errorMessage = (error, fallback) =>
  error?.response?.data?.message || error?.message || fallback;
const getDownloadName = (disposition, fallback) => {
  const match = String(disposition || "").match(/filename="?([^";]+)"?/i);
  return match?.[1] || fallback;
};
const makeCharge = () => ({
  key:
    typeof crypto !== "undefined" && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`,
  type: "FREIGHT",
  allocationMethod: "BY_QUANTITY",
  description: "",
  amount: "",
  manualAllocations: {},
});
const emptyForm = () => ({
  purchaseId: "",
  referenceNo: "",
  effectiveDate: dateInputValue(),
  vendorName: "",
  paidAmount: "0",
  paymentMethod: "CASH",
  notes: "",
  charges: [makeCharge()],
});

const allocateByWeights = (totalCents, rows) => {
  const totalWeight = rows.reduce((sum, row) => sum + Number(row.weight || 0), 0);
  if (!(totalWeight > 0) || totalCents <= 0) {
    return rows.map((row) => ({ ...row, allocatedCents: 0 }));
  }
  const result = rows.map((row) => {
    const exact = (totalCents * Number(row.weight || 0)) / totalWeight;
    return {
      ...row,
      allocatedCents: Math.floor(exact),
      remainder: exact - Math.floor(exact),
    };
  });
  let remaining =
    totalCents - result.reduce((sum, row) => sum + row.allocatedCents, 0);
  result
    .slice()
    .sort(
      (left, right) =>
        right.remainder - left.remainder || left.id.localeCompare(right.id)
    )
    .forEach((row) => {
      if (remaining <= 0) return;
      const target = result.find((item) => item.id === row.id);
      target.allocatedCents += 1;
      remaining -= 1;
    });
  return result;
};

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

export default function LandedCostAllocation() {
  const canManage = hasPermission("purchases.landed-cost.manage");
  const canPost = hasPermission("purchases.landed-cost.post");

  const [options, setOptions] = useState({ purchases: [] });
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
  const [purchaseFilter, setPurchaseFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [summaryVisible, setSummaryVisible] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const [detailOpen, setDetailOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState("");

  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelNote, setCancelNote] = useState("");

  const loadOptions = useCallback(async () => {
    try {
      const result = await getLandedCostOptions();
      setOptions(result || { purchases: [] });
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to load landed-cost options"));
    }
  }, []);

  const loadList = useCallback(async () => {
    try {
      setLoading(true);
      const result = await getLandedCosts({
        search: search.trim() || undefined,
        status: status === "ALL" ? undefined : status,
        purchaseId: purchaseFilter === "all" ? undefined : purchaseFilter,
        page: pagination.page,
        limit: pagination.limit,
      });
      setRows(result.landedCosts || []);
      setSummary(result.summary || {});
      setPagination((previous) => ({ ...previous, ...(result.pagination || {}) }));
    } catch (error) {
      setRows([]);
      appToast.error(errorMessage(error, "Failed to load landed costs"));
    } finally {
      setLoading(false);
    }
  }, [search, status, purchaseFilter, pagination.page, pagination.limit]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions, refreshVersion]);

  useEffect(() => {
    const timer = setTimeout(loadList, 250);
    return () => clearTimeout(timer);
  }, [loadList, refreshVersion]);

  const selectedPurchase = useMemo(
    () => options.purchases?.find((purchase) => purchase.id === form.purchaseId) || null,
    [options.purchases, form.purchaseId]
  );

  const eligibleItems = useMemo(
    () =>
      (selectedPurchase?.items || []).filter(
        (item) => item.basisQuantity > 0 && item.productBatchId && item.productBatch
      ),
    [selectedPurchase]
  );

  const chargePreviews = useMemo(
    () =>
      form.charges.map((charge) => {
        const totalCents = toCents(charge.amount);
        if (charge.allocationMethod === "MANUAL") {
          return {
            ...charge,
            allocations: eligibleItems.map((item) => ({
              item,
              amount: money(charge.manualAllocations[item.id] || 0),
            })),
          };
        }
        const weighted = allocateByWeights(
          totalCents,
          eligibleItems.map((item) => ({
            id: item.id,
            item,
            weight:
              charge.allocationMethod === "BY_VALUE"
                ? toCents(item.basisValue)
                : item.basisQuantity,
          }))
        );
        return {
          ...charge,
          allocations: weighted.map((row) => ({
            item: row.item,
            amount: fromCents(row.allocatedCents),
          })),
        };
      }),
    [form.charges, eligibleItems]
  );

  const batchPreview = useMemo(() => {
    const batches = new Map();
    for (const item of eligibleItems) {
      const batchId = item.productBatchId;
      if (!batches.has(batchId)) {
        batches.set(batchId, {
          batchId,
          batch: item.productBatch,
          items: new Map(),
          allocatedAmount: 0,
        });
      }
      batches.get(batchId).items.set(item.id, {
        item,
        allocatedAmount: 0,
      });
    }

    chargePreviews.forEach((charge) => {
      charge.allocations.forEach((allocation) => {
        const batch = batches.get(allocation.item.productBatchId);
        const itemRow = batch?.items.get(allocation.item.id);
        if (!batch || !itemRow) return;
        itemRow.allocatedAmount = money(
          itemRow.allocatedAmount + allocation.amount
        );
        batch.allocatedAmount = money(
          batch.allocatedAmount + allocation.amount
        );
      });
    });

    return [...batches.values()].map((row) => {
      const items = [...row.items.values()];
      const basisQuantity = items.reduce(
        (sum, entry) => sum + Number(entry.item.basisQuantity || 0),
        0
      );
      const basisValue = money(
        items.reduce(
          (sum, entry) => sum + Number(entry.item.basisValue || 0),
          0
        )
      );
      const batchQuantity = Math.max(Number(row.batch?.quantity || 0), 0);
      const attributableQuantity = Math.min(batchQuantity, basisQuantity);
      const targetCapitalized =
        basisQuantity > 0
          ? money(row.allocatedAmount * attributableQuantity / basisQuantity)
          : 0;
      const oldCost = money(row.batch?.costPrice);
      const projectedCost =
        batchQuantity > 0 && targetCapitalized > 0
          ? money(oldCost + targetCapitalized / batchQuantity)
          : oldCost;
      const inventoryIncrease = money(
        (projectedCost - oldCost) * batchQuantity
      );
      const expenseRecognized = money(
        row.allocatedAmount - targetCapitalized
      );
      const roundingDifference = money(
        targetCapitalized - inventoryIncrease
      );
      return {
        ...row,
        items,
        basisQuantity,
        basisValue,
        batchQuantity,
        attributableQuantity,
        oldCost,
        projectedCost,
        inventoryIncrease,
        expenseRecognized,
        roundingDifference,
      };
    });
  }, [chargePreviews, eligibleItems]);


  const totalCost = useMemo(
    () => money(form.charges.reduce((sum, charge) => sum + Number(charge.amount || 0), 0)),
    [form.charges]
  );
  const paidAmount = money(form.paidAmount || 0);
  const dueAmount = money(Math.max(totalCost - paidAmount, 0));
  const previewInventoryIncrease = money(
    batchPreview.reduce((sum, row) => sum + row.inventoryIncrease, 0)
  );
  const previewExpenseRecognized = money(
    batchPreview.reduce((sum, row) => sum + row.expenseRecognized, 0)
  );
  const previewRoundingDifference = money(
    batchPreview.reduce((sum, row) => sum + row.roundingDifference, 0)
  );

  const updateCharge = (key, patch) => {
    setForm((previous) => ({
      ...previous,
      charges: previous.charges.map((charge) =>
        charge.key === key ? { ...charge, ...patch } : charge
      ),
    }));
  };

  const updateManualAllocation = (chargeKey, itemId, value) => {
    setForm((previous) => ({
      ...previous,
      charges: previous.charges.map((charge) =>
        charge.key === chargeKey
          ? {
              ...charge,
              manualAllocations: {
                ...charge.manualAllocations,
                [itemId]: value,
              },
            }
          : charge
      ),
    }));
  };

  const openCreate = () => {
    setEditingId("");
    setForm(emptyForm());
    setFormOpen(true);
  };

  const toForm = (landedCost) => ({
    purchaseId: landedCost.purchaseId,
    referenceNo: landedCost.referenceNo || "",
    effectiveDate: dateInputValue(landedCost.effectiveDate),
    vendorName: landedCost.vendorName || "",
    paidAmount: String(landedCost.paidAmount || 0),
    paymentMethod: landedCost.paymentMethod || "CASH",
    notes: landedCost.notes || "",
    charges: (landedCost.charges || []).map((charge) => ({
      key: charge.id,
      type: charge.type,
      allocationMethod: charge.allocationMethod,
      description: charge.description || "",
      amount: String(charge.amount || 0),
      manualAllocations: Object.fromEntries(
        (charge.allocations || []).map((allocation) => [
          allocation.purchaseItemId,
          String(allocation.allocatedAmount || 0),
        ])
      ),
    })),
  });

  const openDetail = async (id) => {
    try {
      setDetailOpen(true);
      setDetailLoading(true);
      const result = await getLandedCost(id);
      setDetail(result.landedCost || null);
    } catch (error) {
      setDetailOpen(false);
      appToast.error(errorMessage(error, "Failed to load landed-cost details"));
    } finally {
      setDetailLoading(false);
    }
  };

  const openEdit = async (id) => {
    try {
      setActionLoading(`edit:${id}`);
      const result = await getLandedCost(id);
      const landedCost = result.landedCost;
      setEditingId(id);
      setForm(toForm(landedCost));
      setFormOpen(true);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to load landed cost"));
    } finally {
      setActionLoading("");
    }
  };

  const buildPayload = () => ({
    purchaseId: form.purchaseId,
    referenceNo: form.referenceNo.trim() || undefined,
    effectiveDate: form.effectiveDate,
    vendorName: form.vendorName.trim() || undefined,
    paidAmount,
    paymentMethod: paidAmount > 0 ? form.paymentMethod : undefined,
    notes: form.notes.trim() || undefined,
    charges: form.charges.map((charge) => ({
      type: charge.type,
      allocationMethod: charge.allocationMethod,
      description: charge.description.trim() || undefined,
      amount: money(charge.amount),
      manualAllocations:
        charge.allocationMethod === "MANUAL"
          ? eligibleItems.map((item) => ({
              purchaseItemId: item.id,
              amount: money(charge.manualAllocations[item.id] || 0),
            }))
          : undefined,
    })),
  });

  const validateForm = () => {
    if (!form.purchaseId) return "Select a received purchase";
    if (!eligibleItems.length) return "The purchase has no allocatable batch items";
    if (!form.effectiveDate) return "Effective date is required";
    if (!form.charges.length) return "Add at least one charge";
    if (form.charges.some((charge) => money(charge.amount) <= 0)) {
      return "Every charge amount must be greater than zero";
    }
    if (paidAmount < 0 || paidAmount > totalCost) {
      return "Paid amount must be between zero and total cost";
    }
    for (const charge of chargePreviews) {
      if (charge.allocationMethod === "MANUAL") {
        const manualTotal = money(
          charge.allocations.reduce((sum, allocation) => sum + allocation.amount, 0)
        );
        if (manualTotal !== money(charge.amount)) {
          return `${formatStatus(charge.type)} manual allocations must equal ${formatMoney(
            charge.amount
          )}`;
        }
      }
    }
    return "";
  };

  const saveForm = async () => {
    const validation = validateForm();
    if (validation) {
      appToast.error(validation);
      return;
    }
    try {
      setSaving(true);
      if (editingId) {
        await updateLandedCost(editingId, buildPayload());
        appToast.success("Landed cost updated");
      } else {
        await createLandedCost(buildPayload());
        appToast.success("Landed cost draft created");
      }
      setFormOpen(false);
      setEditingId("");
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to save landed cost"));
    } finally {
      setSaving(false);
    }
  };

  const runPost = async (id) => {
    if (!window.confirm("Post this landed cost to inventory and accounting? This cannot be edited afterward.")) {
      return;
    }
    try {
      setActionLoading(`post:${id}`);
      await postLandedCost(id);
      appToast.success("Landed cost posted successfully");
      if (detail?.id === id) await openDetail(id);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to post landed cost"));
    } finally {
      setActionLoading("");
    }
  };

  const runCancel = async () => {
    if (!detail?.id || !cancelNote.trim()) {
      appToast.error("Cancellation note is required");
      return;
    }
    try {
      setActionLoading(`cancel:${detail.id}`);
      await cancelLandedCost(detail.id, cancelNote.trim());
      appToast.success("Landed cost cancelled");
      setCancelOpen(false);
      setCancelNote("");
      await openDetail(detail.id);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to cancel landed cost"));
    } finally {
      setActionLoading("");
    }
  };

  const runDelete = async (id) => {
    if (!window.confirm("Delete this draft landed cost?")) return;
    try {
      setActionLoading(`delete:${id}`);
      await deleteLandedCost(id);
      appToast.success("Draft landed cost deleted");
      if (detail?.id === id) setDetailOpen(false);
      setRefreshVersion((value) => value + 1);
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to delete landed cost"));
    } finally {
      setActionLoading("");
    }
  };

  const runExport = async (id, format) => {
    try {
      setActionLoading(`export:${id}:${format}`);
      const result = await exportLandedCost(id, format);
      saveAs(
        result.blob,
        getDownloadName(result.disposition, `landed-cost.${format}`)
      );
    } catch (error) {
      appToast.error(errorMessage(error, "Failed to export landed cost"));
    } finally {
      setActionLoading("");
    }
  };

  return (
    <div className="space-y-4">
      <ProductsDate />

      <div className="flex flex-wrap items-start justify-between gap-3">
        <ProductHeader
          title="Landed Cost Allocation"
          breadcrumbs={[
            { label: "Dashboard" },
            { label: "Landed Cost Allocation", active: true },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2 pt-2">
          <Button
            variant="outline"
            size="icon"
            className="h-10 w-10 rounded-md border-slate-200 bg-white shadow-sm hover:bg-slate-50 dark:bg-slate-800"
            onClick={() => setRefreshVersion((value) => value + 1)}
            title="Refresh"
            aria-label="Refresh landed costs"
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

          {canManage ? (
            <Button
              size="sm"
              className="h-10 rounded-md bg-[#0b5ed7] px-4 font-semibold text-white hover:bg-[#0a58ca]"
              onClick={openCreate}
            >
              <Plus className="mr-2 h-4 w-4" /> New Landed Cost
            </Button>
          ) : null}
        </div>
      </div>

      {summaryVisible ? (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          <SummaryCard
            label="Filtered Total"
            value={formatMoney(summary.totalCost)}
            helper="Additional costs in current filter"
            icon={CircleDollarSign}
          />
          <SummaryCard
            label="Posted"
            value={summary.postedCount || 0}
            helper={`${formatMoney(summary.postedTotal)} capitalized`}
            icon={PackageCheck}
          />
          <SummaryCard
            label="Drafts"
            value={summary.draftCount || 0}
            helper="Waiting for review and posting"
            icon={FilePenLine}
          />
          <SummaryCard
            label="Inventory Increase"
            value={formatMoney(summary.inventoryIncrease)}
            helper="Capitalized into available stock"
            icon={Calculator}
          />
          <SummaryCard
            label="Expense Recognized"
            value={formatMoney(summary.expenseRecognized)}
            helper={`Unit rounding ${formatMoney(summary.roundingDifference)}`}
            icon={CircleDollarSign}
          />
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-900">
        <div className="relative min-w-[260px] flex-1">
          <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setPagination((previous) => ({ ...previous, page: 1 }));
            }}
            placeholder="Search reference, purchase, supplier or vendor"
            className="max-w-xl pl-8 dark:bg-slate-950"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={status}
            onValueChange={(value) => {
              setStatus(value);
              setPagination((previous) => ({ ...previous, page: 1 }));
            }}
          >
            <SelectTrigger className="w-44 dark:bg-slate-950">
              <SelectValue placeholder="Status" />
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
            value={purchaseFilter}
            onValueChange={(value) => {
              setPurchaseFilter(value);
              setPagination((previous) => ({ ...previous, page: 1 }));
            }}
          >
            <SelectTrigger className="w-64 dark:bg-slate-950">
              <SelectValue placeholder="Purchase" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Purchases</SelectItem>
              {(options.purchases || []).map((purchase) => (
                <SelectItem key={purchase.id} value={purchase.id}>
                  {purchase.referenceNo} — {purchase.supplier?.name || "No supplier"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="overflow-x-auto rounded-md border">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-200 dark:bg-slate-800">
              <TableHead>Reference</TableHead>
              <TableHead>Purchase</TableHead>
              <TableHead>Vendor</TableHead>
              <TableHead>Date</TableHead>
              <TableHead>Charges</TableHead>
              <TableHead className="text-right">Total Cost</TableHead>
              <TableHead className="text-right">Inventory Increase</TableHead>
              <TableHead className="text-right">Expense</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="w-16 text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={10} className="h-24 text-center">
                  <div className="inline-flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading landed costs...
                  </div>
                </TableCell>
              </TableRow>
            ) : rows.length ? (
              rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell className="font-medium">{row.referenceNo}</TableCell>
                  <TableCell>
                    <div>{row.purchase?.referenceNo || "—"}</div>
                    <div className="text-xs text-muted-foreground">
                      {row.purchase?.supplier?.name || "No supplier"}
                    </div>
                  </TableCell>
                  <TableCell>{row.vendorName || "—"}</TableCell>
                  <TableCell>{formatDate(row.effectiveDate)}</TableCell>
                  <TableCell>{row._count?.charges || 0}</TableCell>
                  <TableCell className="text-right">{formatMoney(row.totalCost)}</TableCell>
                  <TableCell className="text-right">{formatMoney(row.inventoryIncrease)}</TableCell>
                  <TableCell className="text-right">{formatMoney(row.expenseRecognized)}</TableCell>
                  <TableCell><StatusBadge status={row.status} /></TableCell>
                  <TableCell className="text-right">
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          aria-label={`Actions for ${row.referenceNo}`}
                        >
                          <MoreHorizontal className="h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-44">
                        <DropdownMenuItem forceVisible onClick={() => openDetail(row.id)}>
                          <Eye className="h-4 w-4" /> View
                        </DropdownMenuItem>
                        {canManage && row.status === "DRAFT" ? (
                          <DropdownMenuItem
                            forceVisible
                            disabled={actionLoading === `edit:${row.id}`}
                            onClick={() => openEdit(row.id)}
                          >
                            <FilePenLine className="h-4 w-4" /> Edit
                          </DropdownMenuItem>
                        ) : null}
                        {canPost && row.status === "DRAFT" ? (
                          <DropdownMenuItem
                            forceVisible
                            disabled={actionLoading === `post:${row.id}`}
                            onClick={() => runPost(row.id)}
                          >
                            <Send className="h-4 w-4" /> Post
                          </DropdownMenuItem>
                        ) : null}
                        {canManage && row.status === "DRAFT" ? (
                          <DropdownMenuItem
                            forceVisible
                            variant="destructive"
                            disabled={actionLoading === `delete:${row.id}`}
                            onClick={() => runDelete(row.id)}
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
                <TableCell colSpan={10} className="h-24 text-center text-muted-foreground">
                  No landed costs found.
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      <Pagination pagination={pagination} setPagination={setPagination} />
      <Footer />

      <Dialog open={formOpen} onOpenChange={(open) => !saving && setFormOpen(open)}>
        <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingId ? "Edit Landed Cost" : "New Landed Cost"}</DialogTitle>
            <DialogDescription>
              The server recalculates every allocation. Posted records become immutable.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
            <div className="space-y-2 md:col-span-2">
              <Label>Received Purchase *</Label>
              <Select
                value={form.purchaseId}
                disabled={Boolean(editingId)}
                onValueChange={(value) =>
                  setForm((previous) => ({
                    ...previous,
                    purchaseId: value,
                    charges: previous.charges.map((charge) => ({
                      ...charge,
                      manualAllocations: {},
                    })),
                  }))
                }
              >
                <SelectTrigger><SelectValue placeholder="Select received purchase" /></SelectTrigger>
                <SelectContent>
                  {(options.purchases || []).map((purchase) => (
                    <SelectItem key={purchase.id} value={purchase.id}>
                      {purchase.referenceNo} — {purchase.supplier?.name || "No supplier"} — {formatMoney(purchase.netTotalAmount || purchase.totalAmount)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Reference No</Label>
              <Input
                value={form.referenceNo}
                onChange={(event) => setForm((previous) => ({ ...previous, referenceNo: event.target.value }))}
                placeholder="Auto generated when blank"
              />
            </div>
            <div className="space-y-2">
              <Label>Effective Date *</Label>
              <Input
                type="date"
                value={form.effectiveDate}
                onChange={(event) => setForm((previous) => ({ ...previous, effectiveDate: event.target.value }))}
              />
            </div>
            <div className="space-y-2 md:col-span-2">
              <Label>Vendor / Service Provider</Label>
              <Input
                value={form.vendorName}
                onChange={(event) => setForm((previous) => ({ ...previous, vendorName: event.target.value }))}
                placeholder="Freight forwarder, customs agent, insurer..."
              />
            </div>
            <div className="space-y-2">
              <Label>Paid Amount</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.paidAmount}
                onChange={(event) => setForm((previous) => ({ ...previous, paidAmount: event.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Payment Method</Label>
              <Select
                value={form.paymentMethod}
                disabled={paidAmount <= 0}
                onValueChange={(value) => setForm((previous) => ({ ...previous, paymentMethod: value }))}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((item) => (
                    <SelectItem key={item} value={item}>{formatStatus(item)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2 md:col-span-2 xl:col-span-4">
              <Label>Notes</Label>
              <Textarea
                value={form.notes}
                onChange={(event) => setForm((previous) => ({ ...previous, notes: event.target.value }))}
                placeholder="Invoice numbers, shipment details or review notes"
              />
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium">Cost Components</h3>
                <p className="text-xs text-muted-foreground">
                  Each component can use its own quantity, value or manual allocation basis.
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setForm((previous) => ({ ...previous, charges: [...previous.charges, makeCharge()] }))}
              >
                <Plus className="mr-2 h-4 w-4" /> Add Charge
              </Button>
            </div>

            {form.charges.map((charge, index) => {
              const preview = chargePreviews[index];
              const manualTotal = money(
                (preview?.allocations || []).reduce((sum, allocation) => sum + allocation.amount, 0)
              );
              return (
                <Card key={charge.key}>
                  <CardContent className="space-y-4 p-4">
                    <div className="grid gap-3 md:grid-cols-[160px_190px_1fr_170px_auto]">
                      <div className="space-y-2">
                        <Label>Type *</Label>
                        <Select value={charge.type} onValueChange={(value) => updateCharge(charge.key, { type: value })}>
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {CHARGE_TYPES.map((item) => (
                              <SelectItem key={item} value={item}>{formatStatus(item)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Allocation *</Label>
                        <Select
                          value={charge.allocationMethod}
                          onValueChange={(value) => updateCharge(charge.key, { allocationMethod: value })}
                        >
                          <SelectTrigger><SelectValue /></SelectTrigger>
                          <SelectContent>
                            {METHODS.map((item) => (
                              <SelectItem key={item} value={item}>{formatStatus(item)}</SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="space-y-2">
                        <Label>Description</Label>
                        <Input
                          value={charge.description}
                          onChange={(event) => updateCharge(charge.key, { description: event.target.value })}
                          placeholder="Bill or service details"
                        />
                      </div>
                      <div className="space-y-2">
                        <Label>Amount *</Label>
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={charge.amount}
                          onChange={(event) => updateCharge(charge.key, { amount: event.target.value })}
                        />
                      </div>
                      <div className="flex items-end">
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          disabled={form.charges.length === 1}
                          onClick={() => setForm((previous) => ({
                            ...previous,
                            charges: previous.charges.filter((item) => item.key !== charge.key),
                          }))}
                        >
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </div>

                    {charge.allocationMethod === "MANUAL" && eligibleItems.length ? (
                      <div className="rounded-md border p-3">
                        <div className="mb-2 flex items-center justify-between text-sm">
                          <span className="font-medium">Manual item allocation</span>
                          <span className={manualTotal === money(charge.amount) ? "text-emerald-600" : "text-red-600"}>
                            {formatMoney(manualTotal)} / {formatMoney(charge.amount)}
                          </span>
                        </div>
                        <div className="grid gap-2 md:grid-cols-2">
                          {eligibleItems.map((item) => (
                            <div key={item.id} className="grid grid-cols-[1fr_140px] items-center gap-2 rounded border p-2">
                              <div className="min-w-0">
                                <div className="truncate text-sm font-medium">{item.product?.name}</div>
                                <div className="truncate text-xs text-muted-foreground">
                                  {item.productBatch?.batchNo} · Qty {item.basisQuantity}
                                </div>
                              </div>
                              <Input
                                type="number"
                                min="0"
                                step="0.01"
                                value={charge.manualAllocations[item.id] || ""}
                                onChange={(event) => updateManualAllocation(charge.key, item.id, event.target.value)}
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : null}
                  </CardContent>
                </Card>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-[1fr_330px]">
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product(s) / Batch</TableHead>
                    <TableHead className="text-right">Basis / Stock</TableHead>
                    <TableHead className="text-right">Allocated</TableHead>
                    <TableHead className="text-right">Capitalized</TableHead>
                    <TableHead className="text-right">Expense</TableHead>
                    <TableHead className="text-right">Current → Projected Cost</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {batchPreview.length ? batchPreview.map((row) => (
                    <TableRow key={row.batchId}>
                      <TableCell>
                        <div className="font-medium">
                          {row.items.map((entry) => entry.item.product?.name).filter(Boolean).join(", ")}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {row.batch?.batchNo} · Current stock {row.batchQuantity}
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        {row.basisQuantity} / {row.batchQuantity}
                        <div className="text-xs text-muted-foreground">{formatMoney(row.basisValue)}</div>
                      </TableCell>
                      <TableCell className="text-right">{formatMoney(row.allocatedAmount)}</TableCell>
                      <TableCell className="text-right">{formatMoney(row.inventoryIncrease)}</TableCell>
                      <TableCell className="text-right">{formatMoney(row.expenseRecognized)}</TableCell>
                      <TableCell className="text-right">
                        {formatMoney(row.oldCost)} → {formatMoney(row.projectedCost)}
                        {row.roundingDifference ? (
                          <div className="text-xs text-muted-foreground">
                            Rounding {formatMoney(row.roundingDifference)}
                          </div>
                        ) : null}
                      </TableCell>
                    </TableRow>
                  )) : (
                    <TableRow><TableCell colSpan={6} className="h-20 text-center text-muted-foreground">Select a received purchase to preview allocations.</TableCell></TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
            <Card>
              <CardHeader><CardTitle className="text-base">Settlement Summary</CardTitle></CardHeader>
              <CardContent className="space-y-3 text-sm">
                <div className="flex justify-between"><span>Total landed cost</span><strong>{formatMoney(totalCost)}</strong></div>
                <div className="flex justify-between"><span>Paid now</span><strong>{formatMoney(paidAmount)}</strong></div>
                <div className="flex justify-between"><span>Accounts payable</span><strong>{formatMoney(dueAmount)}</strong></div>
                <div className="border-t pt-3 space-y-2">
                  <div className="flex justify-between"><span>Inventory preview</span><strong>{formatMoney(previewInventoryIncrease)}</strong></div>
                  <div className="flex justify-between"><span>Expense preview</span><strong>{formatMoney(previewExpenseRecognized)}</strong></div>
                  <div className="flex justify-between"><span>Rounding preview</span><strong>{formatMoney(previewRoundingDifference)}</strong></div>
                </div>
                <div className="text-xs text-muted-foreground">
                  Posting capitalizes the available-stock share, expenses the consumed-stock share, and credits cash/bank plus accounts payable.
                </div>
              </CardContent>
            </Card>
          </div>

          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setFormOpen(false)}>Cancel</Button>
            <Button disabled={saving} onClick={saveForm}>
              {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              {editingId ? "Save Changes" : "Create Draft"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={detailOpen} onOpenChange={setDetailOpen}>
        <DialogContent className="max-h-[92vh] max-w-6xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Landed Cost Details</DialogTitle>
            <DialogDescription>
              Allocation, capitalization and accounting results for this record.
            </DialogDescription>
          </DialogHeader>
          {detailLoading ? (
            <div className="flex h-40 items-center justify-center"><Loader2 className="h-6 w-6 animate-spin" /></div>
          ) : detail ? (
            <div className="space-y-5">
              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
                <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Reference</div><div className="font-semibold">{detail.referenceNo}</div></CardContent></Card>
                <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Purchase</div><div className="font-semibold">{detail.purchase?.referenceNo}</div></CardContent></Card>
                <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Total Cost</div><div className="font-semibold">{formatMoney(detail.totalCost)}</div></CardContent></Card>
                <Card><CardContent className="p-4"><div className="text-xs text-muted-foreground">Status</div><div className="mt-1"><StatusBadge status={detail.status} /></div></CardContent></Card>
              </div>

              <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4 text-sm">
                <div><span className="text-muted-foreground">Supplier:</span> {detail.purchase?.supplier?.name || "—"}</div>
                <div><span className="text-muted-foreground">Vendor:</span> {detail.vendorName || "—"}</div>
                <div><span className="text-muted-foreground">Effective date:</span> {formatDate(detail.effectiveDate)}</div>
                <div><span className="text-muted-foreground">Payment:</span> {formatMoney(detail.paidAmount)} paid / {formatMoney(detail.dueAmount)} due</div>
                <div><span className="text-muted-foreground">Inventory increase:</span> {formatMoney(detail.inventoryIncrease)}</div>
                <div><span className="text-muted-foreground">Expense recognized:</span> {formatMoney(detail.expenseRecognized)}</div>
                <div><span className="text-muted-foreground">Rounding difference:</span> {formatMoney(detail.roundingDifference)}</div>
                <div><span className="text-muted-foreground">Created by:</span> {detail.createdBy?.fullName || "—"}</div>
                <div><span className="text-muted-foreground">Posted by:</span> {detail.postedBy?.fullName || "—"}</div>
              </div>

              <div className="overflow-x-auto rounded-md border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Charge</TableHead>
                      <TableHead>Method</TableHead>
                      <TableHead>Product / Batch</TableHead>
                      <TableHead className="text-right">Basis</TableHead>
                      <TableHead className="text-right">Allocated</TableHead>
                      <TableHead className="text-right">Unit Increment</TableHead>
                      <TableHead className="text-right">Old → New Cost</TableHead>
                      <TableHead className="text-right">Capitalized</TableHead>
                      <TableHead className="text-right">Expense</TableHead>
                      <TableHead className="text-right">Rounding</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(detail.allocations || []).map((allocation) => (
                      <TableRow key={allocation.id}>
                        <TableCell>{formatStatus(allocation.charge?.type)}</TableCell>
                        <TableCell>{formatStatus(allocation.charge?.allocationMethod)}</TableCell>
                        <TableCell>
                          <div className="font-medium">{allocation.product?.name}</div>
                          <div className="text-xs text-muted-foreground">{allocation.productBatch?.batchNo}</div>
                        </TableCell>
                        <TableCell className="text-right">
                          {allocation.basisQuantity} / {formatMoney(allocation.basisValue)}
                        </TableCell>
                        <TableCell className="text-right">{formatMoney(allocation.allocatedAmount)}</TableCell>
                        <TableCell className="text-right">{formatNumber(allocation.perUnitIncrement, 4)}</TableCell>
                        <TableCell className="text-right">
                          {allocation.previousBatchCost == null
                            ? "Pending"
                            : `${formatMoney(allocation.previousBatchCost)} → ${formatMoney(allocation.newBatchCost)}`}
                        </TableCell>
                        <TableCell className="text-right">{formatMoney(allocation.capitalizedAmount)}</TableCell>
                        <TableCell className="text-right">{formatMoney(allocation.expenseRecognized)}</TableCell>
                        <TableCell className="text-right">{formatMoney(allocation.roundingDifference)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {detail.notes ? <div className="rounded-md bg-muted p-3 text-sm"><strong>Notes:</strong> {detail.notes}</div> : null}
              {detail.cancellationNote ? <div className="rounded-md bg-red-50 p-3 text-sm text-red-700"><strong>Cancellation:</strong> {detail.cancellationNote}</div> : null}

              <DialogFooter className="flex-wrap gap-2">
                <Button variant="outline" onClick={() => runExport(detail.id, "csv")} disabled={actionLoading.startsWith("export:")}>
                  <Download className="mr-2 h-4 w-4" /> CSV
                </Button>
                <Button variant="outline" onClick={() => runExport(detail.id, "xlsx")} disabled={actionLoading.startsWith("export:")}>
                  <Download className="mr-2 h-4 w-4" /> Excel
                </Button>
                {canManage && detail.status === "DRAFT" ? (
                  <Button variant="outline" onClick={() => { setDetailOpen(false); openEdit(detail.id); }}>
                    <FilePenLine className="mr-2 h-4 w-4" /> Edit
                  </Button>
                ) : null}
                {canManage && detail.status === "DRAFT" ? (
                  <Button variant="destructive" onClick={() => setCancelOpen(true)}>
                    <XCircle className="mr-2 h-4 w-4" /> Cancel Record
                  </Button>
                ) : null}
                {canPost && detail.status === "DRAFT" ? (
                  <Button onClick={() => runPost(detail.id)} disabled={actionLoading === `post:${detail.id}`}>
                    <Send className="mr-2 h-4 w-4" /> Post to Inventory & Accounting
                  </Button>
                ) : null}
              </DialogFooter>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel Landed Cost</DialogTitle>
            <DialogDescription>
              Cancellation preserves the draft and audit history but prevents future posting.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>Cancellation Note *</Label>
            <Textarea value={cancelNote} onChange={(event) => setCancelNote(event.target.value)} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCancelOpen(false)}>Close</Button>
            <Button variant="destructive" onClick={runCancel} disabled={actionLoading.startsWith("cancel:")}>
              Cancel Landed Cost
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
