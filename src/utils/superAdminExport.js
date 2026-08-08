import { loadPdfLibraries, loadSpreadsheetLibrary } from "@/utils/exportLibraries";
import { formatSuperAdminCurrency } from "@/utils/superAdminFormat";

const MAX_EXPORT_ROWS = 10000;
const PAGE_SIZE = 100;

const getValue = (row, key) => String(key || "")
  .split(".")
  .filter(Boolean)
  .reduce((value, part) => value?.[part], row);

const formatDate = (value) => {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toISOString().slice(0, 10);
};

export const mapRowsForExport = (rows = [], columns = []) => rows.map((row) => {
  const output = {};
  columns.forEach((column) => {
    const rawValue = column.exportValue
      ? column.exportValue(row)
      : getValue(row, column.key);

    if (column.type === "date") {
      output[column.label] = formatDate(rawValue);
    } else if (column.type === "currency") {
      output[column.label] = formatSuperAdminCurrency(rawValue, row.currency || column.currency || "USD");
    } else {
      output[column.label] = rawValue ?? "";
    }
  });
  return output;
});

export const fetchAllSuperAdminRows = async ({
  getList,
  params = {},
  dataKey,
  maxRows = MAX_EXPORT_ROWS,
}) => {
  const first = await getList({ ...params, page: 1, limit: PAGE_SIZE });
  const firstRows = first?.[dataKey] || first?.items || [];
  const pagination = first?.pagination || {};
  const total = Number(pagination.total ?? firstRows.length);
  const totalPages = Math.max(1, Number(pagination.totalPages || Math.ceil(total / PAGE_SIZE) || 1));

  if (total > maxRows) {
    const error = new Error(`Export is limited to ${maxRows.toLocaleString()} rows. Narrow the filters and try again.`);
    error.code = "EXPORT_LIMIT_EXCEEDED";
    throw error;
  }

  const allRows = [...firstRows];
  const concurrency = 4;
  for (let startPage = 2; startPage <= totalPages; startPage += concurrency) {
    const pages = Array.from(
      { length: Math.min(concurrency, totalPages - startPage + 1) },
      (_, index) => startPage + index
    );
    const pageResults = await Promise.all(
      pages.map((page) => getList({ ...params, page, limit: PAGE_SIZE }))
    );
    pageResults.forEach((data) => {
      allRows.push(...(data?.[dataKey] || data?.items || []));
    });
  }

  return allRows.slice(0, maxRows);
};

export const exportSuperAdminRows = async ({
  rows = [],
  columns = [],
  fileName = "super-admin-export",
  title = "Super Admin Export",
  type = "csv",
}) => {
  const exportRows = mapRowsForExport(rows, columns);
  const normalizedType = String(type || "csv").toLowerCase();
  const dateSuffix = new Date().toISOString().slice(0, 10);
  const safeFileName = `${fileName}-${dateSuffix}`;

  if (normalizedType === "excel" || normalizedType === "xlsx") {
    const XLSX = await loadSpreadsheetLibrary();
    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Export");
    XLSX.writeFile(workbook, `${safeFileName}.xlsx`);
    return;
  }

  if (normalizedType === "pdf") {
    const { jsPDF, autoTable } = await loadPdfLibraries();
    const orientation = columns.length > 6 ? "landscape" : "portrait";
    const doc = new jsPDF({ orientation });
    doc.setFontSize(14);
    doc.text(title, 14, 14);
    autoTable(doc, {
      startY: 20,
      head: [columns.map((column) => column.label)],
      body: exportRows.map((row) => columns.map((column) => String(row[column.label] ?? ""))),
      styles: { fontSize: columns.length > 8 ? 7 : 8, cellPadding: 2 },
      headStyles: { fontStyle: "bold" },
    });
    doc.save(`${safeFileName}.pdf`);
    return;
  }

  const XLSX = await loadSpreadsheetLibrary();
  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${safeFileName}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};

export const SUPER_ADMIN_EXPORT_LIMIT = MAX_EXPORT_ROWS;
