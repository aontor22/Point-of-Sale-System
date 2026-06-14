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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

import { ArrowUpDown, FileSpreadsheet, Loader2, Printer, RefreshCw, Search } from "lucide-react";

import ProductHeader from "@/components/ui/ProductHeader";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import { getReportData } from "@/services/reportService";

const moneyKeys = new Set([
  "grandTotal",
  "paidAmount",
  "dueAmount",
  "totalAmount",
  "costPrice",
  "salePrice",
  "stockValue",
  "salesAmount",
  "amount",
  "taxAmount",
  "taxableAmount",
  "subtotal",
  "tax",
  "discount",
  "invoiceAmount",
  "collected",
  "totalSales",
  "totalPurchases",
  "totalRevenue",
  "totalCost",
  "totalExpense",
  "netProfit",
  "netAmount",
  "sales",
  "income",
  "expenses",
  "purchases",
  "grossProfit",
  "totalTax",
]);

const formatMoney = (value) => {
  return `${Number(value || 0).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} BDT`;
};

const formatLabel = (key) => {
  return String(key || "")
    .replace(/([A-Z])/g, " $1")
    .replace(/_/g, " ")
    .replace(/^./, (char) => char.toUpperCase());
};

const formatValue = (key, value, type) => {
  if (type === "money" || moneyKeys.has(key)) return formatMoney(value);
  if (type === "number") return Number(value || 0).toLocaleString();
  return value ?? "-";
};

const statusClass = (value) => {
  const status = String(value || "").toLowerCase();

  if (["completed", "received", "paid", "active", "approved"].includes(status)) {
    return "bg-emerald-100 text-emerald-700";
  }

  if (["pending", "draft", "hold", "processing", "partial"].includes(status)) {
    return "bg-amber-100 text-amber-700";
  }

  if (["cancelled", "void", "returned", "inactive", "failed", "overdue"].includes(status)) {
    return "bg-rose-100 text-rose-700";
  }

  return "bg-slate-100 text-slate-700";
};

const downloadCsv = (filename, columns, rows) => {
  const headers = columns.map((column) => column.label);
  const body = rows.map((row) =>
    columns
      .map((column) => {
        const value = row[column.key] ?? "";
        const escaped = String(value).replace(/"/g, '""');
        return `"${escaped}"`;
      })
      .join(",")
  );

  const csv = [headers.join(","), ...body].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export default function ReportsTablePage({ config }) {
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("all");
  const [dateRange, setDateRange] = useState([null, null]);
  const [startDate, endDate] = dateRange;
  const currentYear = new Date().getFullYear();
  const [reportYear, setReportYear] = useState(currentYear);
  const yearOptions = [currentYear, currentYear - 1, currentYear - 2, currentYear - 3];

  const [loading, setLoading] = useState(false);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });

  const rowsPerPage = pagination.limit || 10;
  const currentPage = pagination.page || 1;
  const totalPages = Math.max(1, pagination.totalPages || 1);

  const params = useMemo(() => {
    return {
      search,
      page: currentPage,
      limit: rowsPerPage,
      ...(status !== "all" && { status }),
      ...(paymentMethod !== "all" && { paymentMethod }),
      ...(!config.yearOnly && startDate && { startDate: startDate.toISOString() }),
      ...(!config.yearOnly && endDate && { endDate: endDate.toISOString() }),
      ...(config.yearOnly && { year: reportYear }),
    };
  }, [search, currentPage, rowsPerPage, status, paymentMethod, startDate, endDate, config.yearOnly, reportYear]);

  const loadReport = async () => {
    try {
      setLoading(true);
      const data = await getReportData(config.reportKey, params);

      setRows(data.rows || []);
      setSummary(data.summary || {});
      setPagination(
        data.pagination || {
          page: 1,
          limit: rowsPerPage,
          total: 0,
          totalPages: 1,
        }
      );
    } catch (error) {
      console.error(`Failed to load ${config.title}`, error);
      setRows([]);
      setSummary({});
      setPagination({ page: 1, limit: rowsPerPage, total: 0, totalPages: 1 });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadReport();
    }, 300);

    return () => clearTimeout(timer);
  }, [params]);

  const setPage = (page) => {
    setPagination((prev) => ({
      ...prev,
      page,
    }));
  };

  const setRowsPerPage = (limit) => {
    setPagination((prev) => ({
      ...prev,
      page: 1,
      limit,
    }));
  };

  const handleRefresh = () => {
    setSearch("");
    setStatus("all");
    setPaymentMethod("all");
    setDateRange([null, null]);
    setReportYear(currentYear);
    setPagination((prev) => ({ ...prev, page: 1 }));
  };

  const handleExport = () => {
    downloadCsv(`${config.reportKey}-report.csv`, config.columns, rows);
  };

  const pageItems = useMemo(() => {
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
  }, [currentPage, totalPages]);

  return (
    <div className="space-y-4">
      {config.yearOnly ? (
        <div className="flex justify-end">
          <Select
            value={String(reportYear)}
            onValueChange={(value) => {
              setReportYear(Number(value));
              setPage(1);
            }}
          >
            <SelectTrigger className="w-[140px] bg-white dark:bg-slate-900">
              <SelectValue placeholder="Year" />
            </SelectTrigger>
            <SelectContent>
              {yearOptions.map((year) => (
                <SelectItem key={year} value={String(year)}>
                  {year}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      ) : (
        <ProductsDate startDate={startDate} endDate={endDate} onChange={setDateRange} />
      )}

      <div className="flex items-start gap-3">
        <ProductHeader
          title={config.title}
          breadcrumbs={[
            { label: "Dashboard" },
            { label: config.title, active: true },
          ]}
        />

        <div className="ml-auto flex items-center gap-2">
          <Button variant="outline" size="icon" onClick={handleExport} title="Export CSV">
            <FileSpreadsheet className="h-4 w-4 text-green-600" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => window.print()} title="Print">
            <Printer className="h-4 w-4 text-slate-700" />
          </Button>
          <Button variant="outline" size="icon" onClick={handleRefresh} title="Refresh">
            <RefreshCw className="h-4 w-4 text-slate-700" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        {config.summaryCards.map((card) => (
          <div key={card.key} className="rounded-md border bg-white p-4 shadow-sm dark:bg-slate-800">
            <p className="text-sm text-muted-foreground">{card.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-800 dark:text-slate-100">
              {formatValue(card.key, summary[card.key], card.type)}
            </p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-white p-3 dark:bg-slate-800">
        <div className="relative w-full max-w-sm">
          <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder={config.searchPlaceholder || "Search report..."}
            className="bg-slate-100 pl-8 dark:bg-slate-900"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-2">
          {config.statusOptions?.length ? (
            <Select
              value={status}
              onValueChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[180px] bg-white dark:bg-slate-900">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Status</SelectItem>
                {config.statusOptions.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null}

          {config.paymentFilter ? (
            <Select
              value={paymentMethod}
              onValueChange={(value) => {
                setPaymentMethod(value);
                setPage(1);
              }}
            >
              <SelectTrigger className="w-[180px] bg-white dark:bg-slate-900">
                <SelectValue placeholder="Payment" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Payments</SelectItem>
                <SelectItem value="CASH">Cash</SelectItem>
                <SelectItem value="CARD">Card</SelectItem>
                <SelectItem value="BANK">Bank</SelectItem>
                <SelectItem value="BKASH">bKash</SelectItem>
                <SelectItem value="NAGAD">Nagad</SelectItem>
                <SelectItem value="MULTIPLE">Multiple</SelectItem>
              </SelectContent>
            </Select>
          ) : null}
        </div>
      </div>

      <div className="overflow-hidden rounded-md border bg-white dark:bg-slate-900">
        <Table>
          <TableHeader>
            <TableRow className="bg-slate-200 dark:bg-slate-800">
              {config.columns.map((column) => (
                <TableHead key={column.key}>
                  <div className="flex items-center gap-1 whitespace-nowrap">
                    <span>{column.label}</span>
                    {column.sort !== false ? <ArrowUpDown className="h-3.5 w-3.5" /> : null}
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
                <TableCell colSpan={config.columns.length} className="h-24 text-center text-muted-foreground">
                  No report data found
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row, index) => (
                <TableRow key={row.id || index}>
                  {config.columns.map((column) => {
                    const value = row[column.key];

                    if (column.type === "status") {
                      return (
                        <TableCell key={column.key}>
                          <span className={`rounded-full px-2 py-1 text-xs font-semibold ${statusClass(value)}`}>
                            {value || "-"}
                          </span>
                        </TableCell>
                      );
                    }

                    return (
                      <TableCell key={column.key}>
                        {formatValue(column.key, value, column.type)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center text-sm text-muted-foreground">
          <span className="p-4">Row per page:</span>
          <Select
            value={String(rowsPerPage)}
            onValueChange={(value) => setRowsPerPage(Number(value))}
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
            onClick={() => setPage(Math.max(1, currentPage - 1))}
          >
            Prev
          </Button>

          {pageItems.map((item, idx) =>
            typeof item === "number" ? (
              <Button
                key={idx}
                className={
                  item === currentPage
                    ? "bg-blue-600 text-white hover:bg-blue-700"
                    : "bg-white text-slate-800 hover:bg-gray-200 dark:bg-slate-700 dark:text-white dark:hover:bg-slate-600"
                }
                size="sm"
                onClick={() => setPage(item)}
              >
                {item}
              </Button>
            ) : (
              <Button key={idx} variant="ghost" size="sm" disabled>
                …
              </Button>
            )
          )}

          <Button
            variant="ghost"
            size="sm"
            disabled={currentPage === totalPages}
            onClick={() => setPage(Math.min(totalPages, currentPage + 1))}
          >
            Next
          </Button>
        </div>
      </div>

      <Footer />
    </div>
  );
}
