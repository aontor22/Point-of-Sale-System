"use strict";

const PDFDocument = require("pdfkit");
const XLSX = require("xlsx");

const MAX_EXPORT_ROWS = 10_000;

const REPORT_EXPORT_DEFINITIONS = Object.freeze({
  sales: {
    title: "Sales Report",
    columns: [
      ["sku", "SKU"],
      ["productName", "Product Name"],
      ["brand", "Brand"],
      ["category", "Category"],
      ["soldQty", "Sold Qty"],
      ["soldAmount", "Sold Amount"],
      ["instockQty", "Instock Qty"],
    ],
  },
  purchases: {
    title: "Purchase Report",
    columns: [
      ["referenceNo", "Reference"],
      ["sku", "SKU"],
      ["dueDate", "Due Date"],
      ["productName", "Product Name"],
      ["category", "Category"],
      ["instockQty", "Instock Qty"],
      ["purchaseQty", "Purchase Qty"],
      ["purchaseAmount", "Purchase Amount"],
    ],
  },
  inventory: {
    title: "Inventory Report",
    columns: [
      ["sku", "SKU"],
      ["productName", "Product Name"],
      ["category", "Category"],
      ["unit", "Unit"],
      ["instock", "InStock"],
    ],
  },
  invoices: {
    title: "Invoice Report",
    columns: [
      ["invoiceNo", "Invoice Number"],
      ["customer", "Customer"],
      ["dueDate", "Due Date"],
      ["amount", "Amount"],
      ["paid", "Paid"],
      ["amountDue", "Amount Due"],
      ["status", "Status"],
    ],
  },
  suppliers: {
    title: "Supplier Report",
    columns: [
      ["reference", "Reference"],
      ["code", "ID"],
      ["supplier", "Supplier"],
      ["totalItems", "Total Items"],
      ["amount", "Amount"],
      ["paymentMethod", "Payment Method"],
      ["status", "Status"],
    ],
  },
  customers: {
    title: "Customer Report",
    columns: [
      ["reference", "Reference"],
      ["code", "Code"],
      ["customer", "Customer"],
      ["totalOrders", "Total Orders"],
      ["amount", "Amount"],
      ["paymentMethod", "Payment Method"],
      ["status", "Status"],
    ],
  },
  products: {
    title: "Product Report",
    columns: [
      ["sku", "SKU"],
      ["productName", "Product Name"],
      ["category", "Category"],
      ["brand", "Brand"],
      ["qty", "Qty"],
      ["price", "Price"],
      ["totalOrdered", "Total Ordered"],
      ["revenue", "Revenue"],
    ],
  },
  expenses: {
    title: "Expense Report",
    columns: [
      ["date", "Date"],
      ["category", "Category"],
      ["vendor", "Vendor"],
      ["description", "Description"],
      ["paymentMethod", "Payment Method"],
      ["amount", "Amount"],
      ["status", "Status"],
    ],
  },
  incomes: {
    title: "Income Report",
    columns: [
      ["date", "Date"],
      ["source", "Source"],
      ["category", "Category"],
      ["invoiceNo", "Invoice"],
      ["paymentMethod", "Payment Method"],
      ["amount", "Amount"],
      ["status", "Status"],
    ],
  },
  taxes: {
    title: "Tax Report",
    columns: [
      ["date", "Date"],
      ["invoiceNo", "Invoice No"],
      ["customer", "Customer"],
      ["taxableAmount", "Taxable Amount"],
      ["taxAmount", "Tax"],
      ["grandTotal", "Grand Total"],
      ["status", "Status"],
    ],
  },
  "profit-loss": {
    title: "Profit & Loss",
    columns: [
      ["month", "Month"],
      ["sales", "Sales"],
      ["income", "Other Income"],
      ["purchases", "Purchases"],
      ["expenses", "Expenses"],
      ["grossProfit", "Gross Profit"],
      ["netProfit", "Net Profit"],
    ],
  },
  annual: {
    title: "Annual Report",
    columns: [
      ["month", "Month"],
      ["orders", "Orders"],
      ["sales", "Sales"],
      ["purchases", "Purchases"],
      ["expenses", "Expenses"],
      ["income", "Income"],
      ["netAmount", "Net Amount"],
    ],
  },
});

const getExportDefinition = (reportKey) =>
  REPORT_EXPORT_DEFINITIONS[String(reportKey || "").trim().toLowerCase()] || null;

const sanitizeFilenamePart = (value) =>
  String(value || "report")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "") || "report";

const createFilename = (reportKey, format) => {
  const date = new Date().toISOString().slice(0, 10);
  return `${sanitizeFilenamePart(reportKey)}-report-${date}.${format}`;
};

const formatCellValue = (value) => {
  if (value === null || value === undefined || value === "") return "-";
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const getExportRows = (rows, columns) =>
  rows.map((row) =>
    columns.reduce((record, [key, label]) => {
      record[label] = row?.[key] ?? "-";
      return record;
    }, {})
  );

const csvEscape = (value) => {
  const text = formatCellValue(value);
  if (/[",\r\n]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
};

const buildCsv = ({ rows, columns }) => {
  const header = columns.map(([, label]) => csvEscape(label)).join(",");
  const body = rows.map((row) =>
    columns.map(([key]) => csvEscape(row?.[key])).join(",")
  );
  return Buffer.from(`\uFEFF${[header, ...body].join("\r\n")}`, "utf8");
};

const buildXlsx = ({ title, summary, rows, columns }) => {
  const workbook = XLSX.utils.book_new();
  const sheetRows = [
    [title],
    [`Generated: ${new Date().toISOString()}`],
    ...Object.entries(summary || {}).map(([key, value]) => [key, value]),
    [],
    columns.map(([, label]) => label),
    ...rows.map((row) => columns.map(([key]) => row?.[key] ?? "-")),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(sheetRows);
  worksheet["!cols"] = columns.map(([, label]) => ({
    wch: Math.min(Math.max(String(label).length + 4, 14), 32),
  }));
  XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
  return XLSX.write(workbook, { type: "buffer", bookType: "xlsx" });
};

const truncatePdfText = (value, maxLength = 34) => {
  const text = formatCellValue(value).replace(/\s+/g, " ").trim();
  return text.length > maxLength ? `${text.slice(0, maxLength - 1)}…` : text;
};

const buildPdf = ({ title, summary, rows, columns }) =>
  new Promise((resolve, reject) => {
    const chunks = [];
    const document = new PDFDocument({
      size: "A4",
      layout: "landscape",
      margins: { top: 28, right: 24, bottom: 28, left: 24 },
      info: { Title: title, Author: "Zensoft POS" },
    });

    document.on("data", (chunk) => chunks.push(chunk));
    document.on("error", reject);
    document.on("end", () => resolve(Buffer.concat(chunks)));

    const pageWidth = document.page.width - document.page.margins.left - document.page.margins.right;
    const columnWidth = pageWidth / columns.length;
    const rowHeight = 18;

    const drawHeader = () => {
      document.font("Helvetica-Bold").fontSize(16).text(title, { align: "center" });
      document.moveDown(0.25);
      document.font("Helvetica").fontSize(8).text(`Generated: ${new Date().toISOString()}`, {
        align: "center",
      });
      document.moveDown(0.5);

      const summaryText = Object.entries(summary || {})
        .map(([key, value]) => `${key}: ${formatCellValue(value)}`)
        .join("   |   ");
      if (summaryText) {
        document.fontSize(7).text(truncatePdfText(summaryText, 180), {
          align: "left",
        });
        document.moveDown(0.5);
      }

      const y = document.y;
      document.font("Helvetica-Bold").fontSize(7);
      columns.forEach(([, label], index) => {
        document.text(truncatePdfText(label, 18), document.page.margins.left + index * columnWidth + 2, y + 5, {
          width: columnWidth - 4,
          height: rowHeight - 4,
          ellipsis: true,
        });
      });
      document
        .moveTo(document.page.margins.left, y + rowHeight)
        .lineTo(document.page.width - document.page.margins.right, y + rowHeight)
        .stroke();
      document.y = y + rowHeight;
    };

    drawHeader();
    document.font("Helvetica").fontSize(6.5);

    rows.forEach((row) => {
      if (document.y + rowHeight > document.page.height - document.page.margins.bottom) {
        document.addPage();
        drawHeader();
        document.font("Helvetica").fontSize(6.5);
      }

      const y = document.y;
      columns.forEach(([key], index) => {
        document.text(
          truncatePdfText(row?.[key], 28),
          document.page.margins.left + index * columnWidth + 2,
          y + 4,
          {
            width: columnWidth - 4,
            height: rowHeight - 4,
            ellipsis: true,
          }
        );
      });
      document
        .moveTo(document.page.margins.left, y + rowHeight)
        .lineTo(document.page.width - document.page.margins.right, y + rowHeight)
        .opacity(0.2)
        .stroke()
        .opacity(1);
      document.y = y + rowHeight;
    });

    document.end();
  });

const createReportExport = async ({ reportKey, format, rows, summary }) => {
  const definition = getExportDefinition(reportKey);
  if (!definition) {
    const error = new Error("Unsupported report type");
    error.statusCode = 404;
    error.code = "REPORT_EXPORT_UNSUPPORTED_REPORT";
    throw error;
  }

  const normalizedFormat = String(format || "xlsx").trim().toLowerCase();
  if (!["csv", "xlsx", "pdf"].includes(normalizedFormat)) {
    const error = new Error("Export format must be csv, xlsx or pdf");
    error.statusCode = 400;
    error.code = "REPORT_EXPORT_INVALID_FORMAT";
    throw error;
  }

  const payload = {
    title: definition.title,
    summary: summary || {},
    rows: Array.isArray(rows) ? rows : [],
    columns: definition.columns,
  };

  if (normalizedFormat === "csv") {
    return {
      buffer: buildCsv(payload),
      contentType: "text/csv; charset=utf-8",
      filename: createFilename(reportKey, "csv"),
    };
  }

  if (normalizedFormat === "xlsx") {
    return {
      buffer: buildXlsx(payload),
      contentType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      filename: createFilename(reportKey, "xlsx"),
    };
  }

  return {
    buffer: await buildPdf(payload),
    contentType: "application/pdf",
    filename: createFilename(reportKey, "pdf"),
  };
};

module.exports = {
  MAX_EXPORT_ROWS,
  REPORT_EXPORT_DEFINITIONS,
  createReportExport,
  getExportDefinition,
  getExportRows,
};
