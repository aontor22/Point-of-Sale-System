import { getSettingsPage, getRuntimeSettingsPage } from "@/services/settingsService";
import { mergeRuntimeSettings } from "@/utils/runtimeSettings";
import {
  formatAppDateTime,
  setLocaleSettings,
} from "@/utils/dateTime";
import zensoftLogo from "@/assets/image.png";

const DEFAULT_COMPANY = {
  companyName: "Zensoft POS",
  businessEmail: "admin@zensoftlab.com",
  businessPhone: "+8801000000000",
  businessAddress: "Dhaka, Bangladesh",
  primaryColor: "#2563eb",
  invoiceFooter: "Thank you for your business.",
};

const DEFAULT_INVOICE = {
  receiptNote: "Goods once sold will not be returned without receipt.",
  showTaxOnInvoice: true,
};

const DEFAULT_PRINTER = {
  defaultPrinter: "Thermal Printer",
  paperSize: "80mm",
  defaultPrintTemplate: "Thermal Receipt",
  printCopies: 1,
  showQrOnPrint: true,
  autoPrintReceipt: false,
  printLogo: true,
};

const DEFAULT_TERMS = {
  saleTerms: "Please keep this invoice for future reference.",
  showTermsOnInvoice: true,
};

const DEFAULT_LOCALIZATION = {
  timezone: "Asia/Dhaka",
  dateFormat: "MM/DD/YYYY",
  timeFormat: "12 Hour",
  language: "English (BD)",
};

const escapeHtml = (value = "") =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

const toNumber = (value) => Number(value || 0);

const toBoolean = (value, fallback = false) => {
  if (typeof value === "boolean") return value;
  if (typeof value === "number") return value === 1;
  if (typeof value === "string") {
    const normalized = value.trim().toLowerCase();
    if (["true", "1", "yes", "on", "enabled"].includes(normalized)) return true;
    if (["false", "0", "no", "off", "disabled", ""].includes(normalized)) return false;
  }
  return fallback;
};

const formatDateTime = (value) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "-";
  return formatAppDateTime(date) || "-";
};

const fallbackMoney = (value) => `৳${toNumber(value).toFixed(2)}`;

const getMoneyFormatter = (formatMoney) =>
  typeof formatMoney === "function" ? formatMoney : fallbackMoney;

const uniqueText = (items = [], fallback = "-") => {
  const values = Array.from(new Set(items.filter(Boolean)));
  return values.length ? values.join(", ") : fallback;
};

const getPaymentStatus = (payments = []) => uniqueText(payments.map((item) => item.status));
const getPaymentMethods = (payments = []) => uniqueText(payments.map((item) => item.paymentMethod));

const normalizeCustomFieldValues = (value) => {
  if (!value) return {};

  let parsed = value;
  if (typeof value === "string") {
    try {
      parsed = JSON.parse(value);
    } catch {
      return {};
    }
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};

  return Object.fromEntries(
    Object.entries(parsed).filter(
      ([key, fieldValue]) =>
        key &&
        ["string", "number", "boolean"].includes(typeof fieldValue),
    ),
  );
};

const renderInvoiceCustomFields = (customFields = {}) =>
  Object.entries(customFields)
    .map(
      ([key, value]) =>
        `<p><strong>${escapeHtml(key)}:</strong> ${escapeHtml(value)}</p>`,
    )
    .join("");

const normalizeSale = (sale = {}) => {
  const raw = sale.raw || sale;
  const items = Array.isArray(raw.items) ? raw.items : [];
  const payments = Array.isArray(raw.payments) ? raw.payments : [];

  return {
    id: raw.id || sale.id || "-",
    invoiceNo: raw.invoiceNo || sale.invoiceNo || raw.transactionNo || sale.transactionNo || "-",
    transactionNo: raw.transactionNo || sale.transactionNo || "-",
    createdAt: raw.createdAt || sale.createdAt || sale.date || new Date().toISOString(),
    customerName: raw.customer?.name || sale.customerName || "Walk-in Customer",
    customerPhone: raw.customer?.phone || sale.customerPhone || "-",
    storeName: raw.store?.name || sale.store || "-",
    warehouseName: raw.warehouse?.name || sale.warehouse || "-",
    status: raw.status || sale.status || "-",
    subtotal: toNumber(raw.netSubtotal ?? sale.netSubtotal ?? raw.subtotal ?? sale.subtotal),
    discount: toNumber(raw.netDiscount ?? sale.netDiscount ?? raw.discount ?? sale.discount),
    promotionLabel:
      raw.couponCode || raw.discountName || raw.coupon?.code || raw.appliedDiscount?.name || "",
    giftCardNo: raw.giftCardNo || raw.giftCard?.cardNo || "",
    giftCardAmount: toNumber(raw.giftCardAmount ?? sale.giftCardAmount),
    tax: toNumber(raw.netTax ?? sale.netTax ?? raw.tax ?? sale.tax),
    shipping: toNumber(raw.netShipping ?? sale.netShipping ?? raw.shipping ?? sale.shipping),
    grandTotal: toNumber(raw.grandTotal ?? sale.grandTotal),
    paidAmount: toNumber(raw.paidAmount ?? sale.paidAmount),
    dueAmount: toNumber(raw.dueAmount ?? sale.dueAmount),
    paymentMethods: getPaymentMethods(payments) || sale.paymentMethods || "-",
    paymentStatus: getPaymentStatus(payments) || sale.paymentStatus || "-",
    customFields: normalizeCustomFieldValues(raw.customFields ?? sale.customFields),
    payments,
    items: items.map((item, index) => {
      const product = item.product || {};
      const quantity = toNumber(item.quantity || item.qty);
      const price = toNumber(item.price);
      const subtotal = toNumber(item.subtotal || quantity * price);

      return {
        sl: index + 1,
        name: product.name || item.name || "Product",
        sku: product.sku || item.sku || "-",
        quantity,
        price,
        subtotal,
      };
    }),
  };
};

const fetchPrintSettings = async () => {
  const [company, invoice, printer, terms, localization] = await Promise.allSettled([
    getRuntimeSettingsPage("general", "company-profile"),
    getRuntimeSettingsPage("general", "invoice-receipt"),
    getSettingsPage("other", "printer"),
    getSettingsPage("other", "terms"),
    getRuntimeSettingsPage("general", "localization"),
  ]);

  const companySettings = mergeRuntimeSettings(
    company.value?.settings || {},
    DEFAULT_COMPANY,
  );
  const invoiceSettings = mergeRuntimeSettings(
    invoice.value?.settings || {},
    DEFAULT_INVOICE,
  );
  const printerSettings = mergeRuntimeSettings(
    printer.value?.settings || {},
    DEFAULT_PRINTER,
  );
  const termsSettings = mergeRuntimeSettings(
    terms.value?.settings || {},
    DEFAULT_TERMS,
  );
  setLocaleSettings(
    mergeRuntimeSettings(
      localization.value?.settings || {},
      DEFAULT_LOCALIZATION,
    ),
  );

  return {
    company: companySettings,
    invoice: {
      ...invoiceSettings,
      showTaxOnInvoice: toBoolean(invoiceSettings.showTaxOnInvoice, DEFAULT_INVOICE.showTaxOnInvoice),
    },
    printer: {
      ...printerSettings,
      showQrOnPrint: toBoolean(printerSettings.showQrOnPrint, DEFAULT_PRINTER.showQrOnPrint),
      autoPrintReceipt: toBoolean(
        printerSettings.autoPrintReceipt,
        DEFAULT_PRINTER.autoPrintReceipt,
      ),
      printLogo: toBoolean(printerSettings.printLogo, DEFAULT_PRINTER.printLogo),
      printCopies: Math.min(
        Math.max(Number.parseInt(printerSettings.printCopies, 10) || 1, 1),
        5,
      ),
    },
    terms: {
      ...termsSettings,
      showTermsOnInvoice: toBoolean(termsSettings.showTermsOnInvoice, DEFAULT_TERMS.showTermsOnInvoice),
    },
  };
};

const makePseudoQrSvg = (value = "") => {
  const text = String(value || "Zensoft POS");
  const cells = 13;
  const size = 91;
  const cell = size / cells;
  let hash = 0;

  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 31 + text.charCodeAt(index)) >>> 0;
  }

  const rects = [];
  for (let y = 0; y < cells; y += 1) {
    for (let x = 0; x < cells; x += 1) {
      const inFinder =
        (x < 4 && y < 4) ||
        (x > cells - 5 && y < 4) ||
        (x < 4 && y > cells - 5);
      const finderBorder =
        inFinder && (x === 0 || y === 0 || x === 3 || y === 3 || x === cells - 4 || y === cells - 4);
      const finderCenter =
        inFinder &&
        ((x >= 1 && x <= 2 && y >= 1 && y <= 2) ||
          (x >= cells - 3 && x <= cells - 2 && y >= 1 && y <= 2) ||
          (x >= 1 && x <= 2 && y >= cells - 3 && y <= cells - 2));
      const filled = finderBorder || finderCenter || (((hash + x * 17 + y * 29 + x * y) % 5) < 2);

      if (filled) {
        rects.push(`<rect x="${(x * cell).toFixed(2)}" y="${(y * cell).toFixed(2)}" width="${cell.toFixed(2)}" height="${cell.toFixed(2)}"/>`);
      }
    }
  }

  return `<svg viewBox="0 0 ${size} ${size}" class="qr" aria-label="Invoice QR"><rect width="${size}" height="${size}" fill="#fff"/>${rects.join("")}</svg>`;
};

const buildDocumentShell = ({ title, css, body }) => `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>${css}</style>
</head>
<body>${body}</body>
</html>`;

const repeatPrintBody = (body, copies = 1) =>
  Array.from(
    { length: Math.min(Math.max(Number.parseInt(copies, 10) || 1, 1), 5) },
    () => `<div class="print-copy">${body}</div>`,
  ).join("");

const buildInvoiceCss = (settings) => `
  @page { size: A4; margin: 14mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #0f172a; font-family: Inter, Arial, sans-serif; background: #fff; }
  .doc { max-width: 900px; margin: 0 auto; }
  .top { display: flex; justify-content: space-between; gap: 24px; border-bottom: 3px solid ${settings.company.primaryColor || "#2563eb"}; padding-bottom: 18px; }
  .brand h1 { margin: 0; font-size: 30px; color: ${settings.company.primaryColor || "#2563eb"}; }
  .brand-logo { width: 48px; height: 48px; margin-bottom: 8px; object-fit: contain; }
  .brand p, .meta p, .party p { margin: 4px 0; color: #475569; font-size: 13px; }
  .badge { display: inline-block; margin-bottom: 8px; border-radius: 999px; background: #eff6ff; color: ${settings.company.primaryColor || "#2563eb"}; padding: 6px 12px; font-size: 12px; font-weight: 700; letter-spacing: .08em; }
  .meta { text-align: right; min-width: 230px; }
  .meta h2 { margin: 0 0 8px; font-size: 24px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; margin: 22px 0; }
  .card { border: 1px solid #e2e8f0; border-radius: 12px; padding: 14px; }
  .card h3 { margin: 0 0 8px; font-size: 13px; color: #64748b; text-transform: uppercase; letter-spacing: .06em; }
  table { width: 100%; border-collapse: collapse; margin-top: 18px; }
  th { background: #f1f5f9; color: #334155; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; text-align: left; padding: 11px; }
  td { border-bottom: 1px solid #e2e8f0; padding: 11px; font-size: 13px; vertical-align: top; }
  .right { text-align: right; }
  .summary { margin-left: auto; width: 330px; margin-top: 18px; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; }
  .summary-row { display: flex; justify-content: space-between; gap: 16px; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; font-size: 13px; }
  .summary-row:last-child { border-bottom: 0; }
  .summary-row.total { background: ${settings.company.primaryColor || "#2563eb"}; color: #fff; font-weight: 800; font-size: 16px; }
  .footer { display: flex; justify-content: space-between; gap: 18px; margin-top: 28px; color: #475569; font-size: 12px; }
  .qr { width: 82px; height: 82px; border: 1px solid #cbd5e1; }
  .signature { margin-top: 38px; border-top: 1px solid #94a3b8; padding-top: 6px; text-align: center; width: 190px; color: #64748b; }
  .print-copy + .print-copy { break-before: page; page-break-before: always; }
  @media print { .no-print { display: none !important; } body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
`;

const buildReceiptCss = (settings) => {
  const configuredPaper = String(settings.printer.paperSize || "80mm");
  const paperSize = configuredPaper === "58mm" ? "58mm" : "80mm";
  const contentWidth = paperSize === "58mm" ? "50mm" : "72mm";

  return `
  @page { size: ${paperSize} auto; margin: 4mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #111827; font-family: "Courier New", monospace; background: #fff; }
  .receipt { width: ${contentWidth}; margin: 0 auto; }
  .center { text-align: center; }
  .brand-logo { width: 38px; height: 38px; margin: 0 auto 4px; object-fit: contain; }
  h1 { margin: 0 0 4px; font-size: 17px; }
  p { margin: 2px 0; font-size: 11px; }
  .line { border-top: 1px dashed #111827; margin: 8px 0; }
  .row { display: flex; justify-content: space-between; gap: 8px; font-size: 11px; margin: 3px 0; }
  .item { margin: 6px 0; }
  .item-name { font-size: 11px; font-weight: 700; }
  .total { font-weight: 800; font-size: 13px; }
  .qr { width: 56px; height: 56px; margin-top: 6px; }
  .print-copy + .print-copy { break-before: page; page-break-before: always; }
  @media print { body { print-color-adjust: exact; -webkit-print-color-adjust: exact; } }
`;
};

const renderA4Invoice = ({ sale, settings, formatMoney }) => {
  const money = getMoneyFormatter(formatMoney);
  const title = `Invoice ${sale.invoiceNo}`;
  const items = sale.items.length
    ? sale.items
    : [{ sl: 1, name: "No item details available", sku: "-", quantity: 0, price: 0, subtotal: 0 }];

  const body = `
    <main class="doc">
      <section class="top">
        <div class="brand">
          <span class="badge">SALE INVOICE</span>
          ${settings.printer.printLogo ? `<img class="brand-logo" src="${escapeHtml(zensoftLogo)}" alt="" />` : ""}
          <h1>${escapeHtml(settings.company.companyName)}</h1>
          <p>${escapeHtml(settings.company.businessAddress)}</p>
          <p>${escapeHtml(settings.company.businessPhone)} · ${escapeHtml(settings.company.businessEmail)}</p>
        </div>
        <div class="meta">
          <h2>Invoice</h2>
          <p><strong>No:</strong> ${escapeHtml(sale.invoiceNo)}</p>
          <p><strong>Transaction:</strong> ${escapeHtml(sale.transactionNo)}</p>
          <p><strong>Date:</strong> ${escapeHtml(formatDateTime(sale.createdAt))}</p>
          <p><strong>Status:</strong> ${escapeHtml(sale.status)}</p>
        </div>
      </section>

      <section class="grid">
        <div class="card party">
          <h3>Bill To</h3>
          <p><strong>${escapeHtml(sale.customerName)}</strong></p>
          <p>${escapeHtml(sale.customerPhone)}</p>
        </div>
        <div class="card party">
          <h3>Store Details</h3>
          <p><strong>Store:</strong> ${escapeHtml(sale.storeName)}</p>
          <p><strong>Warehouse:</strong> ${escapeHtml(sale.warehouseName)}</p>
          <p><strong>Payment:</strong> ${escapeHtml(sale.paymentMethods)} (${escapeHtml(sale.paymentStatus)})</p>
          ${renderInvoiceCustomFields(sale.customFields)}
        </div>
      </section>

      <table>
        <thead>
          <tr>
            <th>#</th>
            <th>Product</th>
            <th>SKU</th>
            <th class="right">Qty</th>
            <th class="right">Price</th>
            <th class="right">Total</th>
          </tr>
        </thead>
        <tbody>
          ${items.map((item) => `
            <tr>
              <td>${item.sl}</td>
              <td>${escapeHtml(item.name)}</td>
              <td>${escapeHtml(item.sku)}</td>
              <td class="right">${escapeHtml(item.quantity)}</td>
              <td class="right">${escapeHtml(money(item.price))}</td>
              <td class="right">${escapeHtml(money(item.subtotal))}</td>
            </tr>
          `).join("")}
        </tbody>
      </table>

      <section class="summary">
        <div class="summary-row"><span>Subtotal</span><strong>${escapeHtml(money(sale.subtotal))}</strong></div>
        <div class="summary-row"><span>Discount${sale.promotionLabel ? ` (${escapeHtml(sale.promotionLabel)})` : ""}</span><strong>- ${escapeHtml(money(sale.discount))}</strong></div>
        ${settings.invoice.showTaxOnInvoice ? `<div class="summary-row"><span>Tax</span><strong>${escapeHtml(money(sale.tax))}</strong></div>` : ""}
        <div class="summary-row"><span>Shipping</span><strong>${escapeHtml(money(sale.shipping))}</strong></div>
        <div class="summary-row total"><span>Grand Total</span><strong>${escapeHtml(money(sale.grandTotal))}</strong></div>
        ${sale.giftCardAmount > 0 ? `<div class="summary-row"><span>Gift Card (${escapeHtml(sale.giftCardNo)})</span><strong>${escapeHtml(money(sale.giftCardAmount))}</strong></div>` : ""}
        <div class="summary-row"><span>Paid</span><strong>${escapeHtml(money(sale.paidAmount))}</strong></div>
        <div class="summary-row"><span>Due</span><strong>${escapeHtml(money(sale.dueAmount))}</strong></div>
      </section>

      <section class="footer">
        <div>
          <p><strong>Notes:</strong> ${escapeHtml(settings.invoice.receiptNote || settings.company.invoiceFooter)}</p>
          ${settings.terms.showTermsOnInvoice ? `<p><strong>Terms:</strong> ${escapeHtml(settings.terms.saleTerms)}</p>` : ""}
        </div>
        <div class="center">
          ${settings.printer.showQrOnPrint ? makePseudoQrSvg(sale.invoiceNo) : ""}
          <p>${escapeHtml(sale.invoiceNo)}</p>
        </div>
        <div class="signature">Authorized Signature</div>
      </section>
    </main>
  `;

  return buildDocumentShell({
    title,
    css: buildInvoiceCss(settings),
    body: repeatPrintBody(body, settings.printer.printCopies),
  });
};

const renderThermalReceipt = ({ sale, settings, formatMoney }) => {
  const money = getMoneyFormatter(formatMoney);
  const title = `Receipt ${sale.invoiceNo}`;
  const items = sale.items.length
    ? sale.items
    : [{ sl: 1, name: "No item details available", sku: "-", quantity: 0, price: 0, subtotal: 0 }];

  const body = `
    <main class="receipt">
      <section class="center">
        ${settings.printer.printLogo ? `<img class="brand-logo" src="${escapeHtml(zensoftLogo)}" alt="" />` : ""}
        <h1>${escapeHtml(settings.company.companyName)}</h1>
        <p>${escapeHtml(settings.company.businessAddress)}</p>
        <p>${escapeHtml(settings.company.businessPhone)}</p>
      </section>
      <div class="line"></div>
      <p><strong>Invoice:</strong> ${escapeHtml(sale.invoiceNo)}</p>
      <p><strong>Date:</strong> ${escapeHtml(formatDateTime(sale.createdAt))}</p>
      <p><strong>Customer:</strong> ${escapeHtml(sale.customerName)}</p>
      <p><strong>Payment:</strong> ${escapeHtml(sale.paymentMethods)}</p>
      ${renderInvoiceCustomFields(sale.customFields)}
      <div class="line"></div>
      ${items.map((item) => `
        <div class="item">
          <div class="item-name">${escapeHtml(item.name)}</div>
          <div class="row"><span>${escapeHtml(item.quantity)} x ${escapeHtml(money(item.price))}</span><strong>${escapeHtml(money(item.subtotal))}</strong></div>
        </div>
      `).join("")}
      <div class="line"></div>
      <div class="row"><span>Subtotal</span><strong>${escapeHtml(money(sale.subtotal))}</strong></div>
      <div class="row"><span>Discount${sale.promotionLabel ? ` (${escapeHtml(sale.promotionLabel)})` : ""}</span><strong>- ${escapeHtml(money(sale.discount))}</strong></div>
      ${settings.invoice.showTaxOnInvoice ? `<div class="row"><span>Tax</span><strong>${escapeHtml(money(sale.tax))}</strong></div>` : ""}
      <div class="row total"><span>Grand Total</span><strong>${escapeHtml(money(sale.grandTotal))}</strong></div>
      ${sale.giftCardAmount > 0 ? `<div class="row"><span>Gift Card (${escapeHtml(sale.giftCardNo)})</span><strong>${escapeHtml(money(sale.giftCardAmount))}</strong></div>` : ""}
      <div class="row"><span>Paid</span><strong>${escapeHtml(money(sale.paidAmount))}</strong></div>
      <div class="row"><span>Due</span><strong>${escapeHtml(money(sale.dueAmount))}</strong></div>
      <div class="line"></div>
      <section class="center">
        <p>${escapeHtml(settings.invoice.receiptNote || settings.company.invoiceFooter)}</p>
        ${settings.printer.showQrOnPrint ? makePseudoQrSvg(sale.invoiceNo) : ""}
        <p>${escapeHtml(sale.invoiceNo)}</p>
      </section>
    </main>
  `;

  return buildDocumentShell({
    title,
    css: buildReceiptCss(settings),
    body: repeatPrintBody(body, settings.printer.printCopies),
  });
};

export const createPrintPreviewWindow = (title = "Print") => {
  const printWindow = window.open("", "_blank", "width=980,height=720");
  if (!printWindow) return null;

  printWindow.document.write(buildDocumentShell({
    title,
    css: "body{font-family:Arial,sans-serif;padding:24px;color:#0f172a} .loader{border:1px solid #e2e8f0;border-radius:12px;padding:18px;max-width:360px}",
    body: '<div class="loader"><strong>Preparing print preview...</strong><p>Please wait.</p></div>',
  }));
  printWindow.document.close();
  return printWindow;
};

export const printSaleDocument = async (saleLike, options = {}) => {
  if (typeof window === "undefined") return false;

  const sale = normalizeSale(saleLike);
  const requestedFormat =
    options.format === "invoice" || options.format === "receipt"
      ? options.format
      : null;
  const title = `Print ${sale.invoiceNo}`;
  const printWindow = options.printWindow || createPrintPreviewWindow(title);

  if (!printWindow) return false;

  try {
    const settings = await fetchPrintSettings();
    const format =
      requestedFormat ||
      (settings.printer.defaultPrintTemplate === "A4 Invoice"
        ? "invoice"
        : "receipt");
    const html = format === "invoice"
      ? renderA4Invoice({ sale, settings, formatMoney: options.formatMoney })
      : renderThermalReceipt({ sale, settings, formatMoney: options.formatMoney });

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();

    window.setTimeout(() => {
      printWindow.focus();
      printWindow.print();
    }, 350);

    return true;
  } catch (error) {
    printWindow.document.open();
    printWindow.document.write(buildDocumentShell({
      title: "Print Error",
      css: "body{font-family:Arial,sans-serif;padding:24px;color:#b91c1c}",
      body: `<h2>Unable to prepare print preview</h2><p>${escapeHtml(error?.message || "Please try again.")}</p>`,
    }));
    printWindow.document.close();
    return false;
  }
};
