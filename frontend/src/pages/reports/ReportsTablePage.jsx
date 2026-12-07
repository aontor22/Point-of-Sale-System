import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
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
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";

import {
  ArrowUpDown,
  Calendar,
  DollarSign,
  Loader2,
  Package,
  ShoppingCart,
  UsersRound,
} from "lucide-react";

import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import ExportsButtonSale from "@/components/ui/ExportButtonSale";
import ProductsHeader from "@/components/ui/ProductHeader";
import RefreshButtons from "@/components/ui/RefreshButton";
import ButtonComponent from "@/components/ui/ChangeButton";

import {
  downloadReportExport,
  getReportData,
  getReportOptions,
} from "@/services/reportService";
import { resolveAssetUrl } from "@/lib/api";
import { useCurrency } from "@/context/CurrencyContext";
import { appToast } from "@/components/ui/AppToast";

import { createReportGuard } from "@/utils/reportAccess";

const defaultSummaryIcons = [ShoppingCart, DollarSign, UsersRound, Package];

const formatValue = (value, type, formatMoney) => {
  if (type === "money") return formatMoney(value);
  if (type === "number") return Number(value || 0).toLocaleString();
  return value ?? "-";
};

const getStatusClass = (status = "") => {
  const text = String(status).toLowerCase();

  if (
    text.includes("paid") ||
    text.includes("received") ||
    text.includes("completed") ||
    text.includes("active")
  ) {
    return "bg-emerald-500 text-white";
  }

  if (text.includes("pending") || text.includes("processing")) {
    return "bg-sky-500 text-white";
  }

  if (text.includes("order") || text.includes("hold") || text.includes("draft")) {
    return "bg-yellow-400 text-white";
  }

  if (
    text.includes("cancel") ||
    text.includes("void") ||
    text.includes("unpaid") ||
    text.includes("inactive")
  ) {
    return "bg-red-500 text-white";
  }

  return "bg-slate-500 text-white";
};

const getInitials = (name = "PR") => {
  return String(name)
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
};

const makePageList = (currentPage, totalPages) => {
  const pages = [];

  if (totalPages <= 7) {
    for (let i = 1; i <= totalPages; i += 1) pages.push(i);
  } else {
    pages.push(1);
    const start = Math.max(2, currentPage - 1);
    const end = Math.min(totalPages - 1, currentPage + 1);

    if (start > 2) pages.push("ellipsis-start");
    for (let i = start; i <= end; i += 1) pages.push(i);
    if (end < totalPages - 1) pages.push("ellipsis-end");
    pages.push(totalPages);
  }

  return pages;
};

const toDateValue = (date) => {
  return new Date(date).toISOString().split("T")[0];
};

const getOptionLabel = (item) => {
  if (item.shortName) return `${item.name} (${item.shortName})`;
  if (item.sku) return `${item.name} (${item.sku})`;
  if (item.code) return `${item.name} (${item.code})`;
  return item.name;
};

function SummaryCards({ config, summary, formatMoney }) {
  if (!config.showSummaryCards || !config.summaryCards?.length) return null;

  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
      {config.summaryCards.map((card, index) => {
        const Icon = defaultSummaryIcons[index % defaultSummaryIcons.length];
        const value = formatValue(summary?.[card.key], card.type, formatMoney);

        return (
          <div
            key={card.key}
            className="rounded-md border bg-white p-5 shadow-sm dark:bg-slate-800"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-9 w-9 items-center justify-center rounded-md text-white ${
                    card.danger ? "bg-red-500" : "bg-emerald-500"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                </div>

                <div>
                  <p className="text-sm text-slate-500">{card.title}</p>
                  <p className="mt-1 text-xl font-bold text-slate-900 dark:text-white">
                    {value}
                  </p>
                </div>
              </div>

              <span className="text-slate-400">⋮</span>
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs text-slate-500">
              <span
                className={`rounded-full px-2 py-0.5 text-white ${
                  card.danger ? "bg-red-500" : "bg-emerald-500"
                }`}
              >
                {card.danger ? "12.2 ↓" : "25.5 ↗"}
              </span>
              From Last Month
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ReportFilters({ config, filters, setFilters, options, onGenerate }) {
  const currentYear = new Date().getFullYear();

  if (config.yearOnly) {
    return (
      <div className="flex items-end justify-between gap-4 rounded-md border bg-white p-4 dark:bg-slate-800">
        <div className="flex-1 items-center space-y-2">
          <label className="text-sm font-medium">Choose Year</label>
          <Select
            value={String(filters.year)}
            onValueChange={(value) =>
              setFilters((prev) => ({ ...prev, year: Number(value) }))
            }
          >
            <SelectTrigger className="w-full dark:bg-slate-900">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              {[currentYear, currentYear - 1, currentYear - 2, currentYear - 3].map(
                (year) => (
                  <SelectItem key={year} value={String(year)}>
                    {year}
                  </SelectItem>
                )
              )}
            </SelectContent>
          </Select>
        </div>

        <Button className="bg-orange-500 text-white" onClick={onGenerate}>
          Generate Report
        </Button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-end justify-between gap-4 rounded-md border bg-white p-4 dark:bg-slate-800">
      <div className="min-w-[210px] flex-1 items-center space-y-2">
        <label className="text-sm font-medium">Choose Date</label>
        <div className="flex items-center gap-2 rounded-md border px-3 py-2 dark:bg-slate-900">
          <Calendar size={16} />
          <input
            type="date"
            value={filters.startDate}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, startDate: e.target.value }))
            }
            className="w-full bg-transparent text-sm outline-none"
          />
          <span className="text-slate-400">-</span>
          <input
            type="date"
            value={filters.endDate}
            onChange={(e) =>
              setFilters((prev) => ({ ...prev, endDate: e.target.value }))
            }
            className="w-full bg-transparent text-sm outline-none"
          />
        </div>
      </div>

      {(config.filters || []).map((filter) => {
        const list = filter.options || options?.[filter.optionKey] || [];

        return (
          <div key={filter.key} className="min-w-[180px] flex-1 items-center space-y-2">
            <label className="text-sm font-medium">{filter.label}</label>
            <Select
              value={filters[filter.key] || "all"}
              onValueChange={(value) =>
                setFilters((prev) => ({ ...prev, [filter.key]: value }))
              }
            >
              <SelectTrigger className="w-full dark:bg-slate-900">
                <SelectValue placeholder={filter.label} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All</SelectItem>
                {list.map((item) => (
                  <SelectItem key={item.value || item.id} value={item.value || item.id}>
                    {item.label || getOptionLabel(item)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        );
      })}

      <Button className="bg-orange-500 text-white" onClick={onGenerate}>
        Generate Report
      </Button>
    </div>
  );
}

function ReportCell({ row, column, formatMoney }) {
  const value = row[column.key];
  const imageFolder = column.imageKey === "productImage" ? "products" : column.imageKey === "supplierImage" ? "suppliers" : column.imageKey === "customerImage" ? "customers" : "";
  const resolvedImage = column.imageKey ? resolveAssetUrl(row[column.imageKey], "", imageFolder) : "";

  if (column.imageKey) {
    return (
      <div className="flex items-center gap-3">
        <div className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-sm bg-slate-100 text-xs font-semibold text-slate-600">
          {resolvedImage ? (
            <img
              src={resolvedImage}
              alt={value || column.label}
              className="h-full w-full object-cover"
              loading="lazy"
              onError={(event) => {
                event.currentTarget.style.display = "none";
              }}
            />
          ) : (
            getInitials(value)
          )}
        </div>

        <span className="font-medium text-slate-800 dark:text-slate-200">
          {value || "-"}
        </span>
      </div>
    );
  }

  if (column.type === "status") {
    return (
      <Badge className={`rounded-md px-3 py-1 font-normal ${getStatusClass(value)}`}>
        {value || "-"}
      </Badge>
    );
  }

  if (column.type === "money") {
    return <span>{formatMoney(value)}</span>;
  }

  if (column.accent) {
    return <span className="font-medium text-orange-600">{value || "-"}</span>;
  }

  return <span>{formatValue(value, column.type, formatMoney)}</span>;
}

export default function ReportsTablePage({ config }) {
  const { formatMoney } = useCurrency();
  const [loading, setLoading] = useState(false);
  const [exportingFormat, setExportingFormat] = useState("");
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    totalPages: 1,
    total: 0,
  });
  const [options, setOptions] = useState({});
  const [filters, setFilters] = useState({
    startDate: toDateValue(new Date(new Date().getFullYear(), 0, 1)),
    endDate: toDateValue(new Date()),
    year: new Date().getFullYear(),
  });

  const authEpoch = useRef(0);
  useEffect(() => {
    const invalidate = () => { authEpoch.current += 1; };
    const onStorage = event => { if (event.key === "zensoft_pos_user" || event.key === null) invalidate(); };
    window.addEventListener("zensoft:auth-changed", invalidate);
    window.addEventListener("storage", onStorage);
    return () => {
      invalidate();
      window.removeEventListener("zensoft:auth-changed", invalidate);
      window.removeEventListener("storage", onStorage);
    };
  }, []);
  const createGuard = useCallback((action = "view") => {
    const epoch = authEpoch.current;
    const allowed = createReportGuard(config.reportKey, action);
    return () => epoch === authEpoch.current && allowed();
  }, [config.reportKey]);

  const filtersRef = useRef(filters);
  const paginationRef = useRef(pagination);
  filtersRef.current = filters;
  paginationRef.current = pagination;

  const pageItems = useMemo(
    () => makePageList(pagination.page, pagination.totalPages),
    [pagination.page, pagination.totalPages]
  );

  const totalValue = useMemo(() => {
    if (!config.showTotalRow || !config.totalKey) return 0;
    return rows.reduce((sum, row) => sum + Number(row[config.totalKey] || 0), 0);
  }, [rows, config.showTotalRow, config.totalKey]);

  const loadOptions = useCallback(async () => {
    const allowed = createGuard();
    if (!allowed()) return;
    try {
      const data = await getReportOptions(config.reportKey);
      if (!allowed()) return;
      setOptions(data || {});
    } catch (error) {
      console.error("Failed to load report options", error);
    }
  }, [config.reportKey, createGuard]);

  const loadReport = useCallback(async (
    nextPage = paginationRef.current.page,
    nextLimit = paginationRef.current.limit
  ) => {
    const allowed = createGuard();
    if (!allowed()) return;
    try {
      setLoading(true);

      const params = {
        page: nextPage,
        limit: nextLimit,
        ...filtersRef.current,
      };

      const data = await getReportData(config.reportKey, params);
      if (!allowed()) return;

      setRows(data.rows || []);
      setSummary(data.summary || {});
      setPagination(
        data.pagination || {
          page: nextPage,
          limit: nextLimit,
          totalPages: 1,
          total: 0,
        }
      );
    } catch (error) {
      console.error(`Failed to load ${config.title}`, error);
      setRows([]);
      setSummary({});
    } finally {
      setLoading(false);
    }
  }, [config.reportKey, config.title, createGuard]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  useEffect(() => {
    loadReport(1, paginationRef.current.limit);
  }, [loadReport]);

  const handleGenerate = () => {
    loadReport(1, pagination.limit);
  };

  const handleRefresh = () => {
    loadReport(pagination.page, pagination.limit);
  };

  const handlePageChange = (page) => {
    loadReport(page, pagination.limit);
  };

  const handleRowsPerPageChange = (value) => {
    loadReport(1, Number(value));
  };

  const handleExport = async (format) => {
    const allowed = createGuard("export");
    if (!allowed()) return;
    try {
      setExportingFormat(format);
      const filename = await downloadReportExport(config.reportKey, format, filters, allowed);
      if (!allowed()) return;
      appToast.success(`${filename} downloaded successfully`);
    } catch (error) {
      if (!allowed()) return;
      console.error(`Failed to export ${config.title}`, error);
      appToast.error(error?.message || "Failed to export report");
    } finally {
      setExportingFormat("");
    }
  };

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
        <RefreshButtons onRefresh={handleRefresh} />
      </div>

      {config.tabs?.length > 0 && (
        <div className="flex flex-wrap gap-4">
          {config.tabs.map((tab, index) => (
            <ButtonComponent
              key={tab}
              title={tab}
              className={
                index === 0
                  ? "bg-orange-500 text-white"
                  : "border bg-white text-gray-700"
              }
            />
          ))}
        </div>
      )}

      <SummaryCards config={config} summary={summary} formatMoney={formatMoney} />

      <ReportFilters
        config={config}
        filters={filters}
        setFilters={setFilters}
        options={options}
        onGenerate={handleGenerate}
      />

      <div className="flex-1 items-center justify-between gap-3 overflow-hidden rounded-md border bg-background p-5 dark:bg-slate-900">
        <div className="flex w-full items-center gap-2 pb-4">
          <h3 className="text-lg font-semibold">
            {config.tableTitle || config.title}
          </h3>

          <div className="ml-auto flex items-center gap-2">
            {createReportGuard(config.reportKey, "export")() && <ExportsButtonSale
              onExportPdf={() => handleExport("pdf")}
              onExportXls={() => handleExport("xlsx")}
              onExportCsv={() => handleExport("csv")}
              loadingFormat={exportingFormat}
            />}
          </div>
        </div>

        <Table>
          <TableHeader>
            <TableRow className="bg-slate-200 dark:bg-slate-800">
              {config.columns.map((column) => (
                <TableHead key={column.key}>
                  <div className="flex items-center gap-1 whitespace-nowrap">
                    <span>{column.label}</span>
                    {column.sortable && <ArrowUpDown className="h-3.5 w-3.5" />}
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>

          <TableBody>
            {loading ? (
              <TableRow>
                <TableCell colSpan={config.columns.length} className="h-24 text-center">
                  <div className="inline-flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading report...
                  </div>
                </TableCell>
              </TableRow>
            ) : rows.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={config.columns.length}
                  className="h-24 text-center text-muted-foreground"
                >
                  No report data found
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row, rowIndex) => (
                <TableRow key={row.id || row.sku || row.reference || rowIndex}>
                  {config.columns.map((column) => (
                    <TableCell key={column.key}>
                      <ReportCell row={row} column={column} formatMoney={formatMoney} />
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>

          {config.showTotalRow && rows.length > 0 && (
            <TableFooter>
              <TableRow className="bg-slate-100 dark:bg-slate-800">
                <TableCell
                  colSpan={Math.max(config.columns.length - 2, 1)}
                  className="text-base font-bold"
                >
                  Total
                </TableCell>
                <TableCell colSpan={2} className="text-base font-bold">
                  {formatMoney(totalValue)}
                </TableCell>
              </TableRow>
            </TableFooter>
          )}
        </Table>

        <div className="flex flex-wrap items-center justify-between gap-3 border-t pt-3">
          <div className="flex items-center text-sm text-muted-foreground">
            <span>Row per page:</span>

            <Select
              value={String(pagination.limit)}
              onValueChange={handleRowsPerPageChange}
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
              disabled={pagination.page <= 1}
              onClick={() => handlePageChange(Math.max(1, pagination.page - 1))}
            >
              Prev
            </Button>

            {pageItems.map((item, idx) =>
              typeof item === "number" ? (
                <Button
                  key={idx}
                  className={
                    item === pagination.page
                      ? "bg-blue-600 text-white hover:bg-blue-700"
                      : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
                  }
                  size="sm"
                  onClick={() => handlePageChange(item)}
                >
                  {item}
                </Button>
              ) : (
                <Button key={idx} variant="ghost" size="sm" disabled>
                  ...
                </Button>
              )
            )}

            <Button
              variant="ghost"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() =>
                handlePageChange(Math.min(pagination.totalPages, pagination.page + 1))
              }
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      <Footer />
    </div>
  );
}
