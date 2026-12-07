const crypto = require("crypto");
const prisma = require("../../config/prisma");
const accounting = require("../finance/accounting.service");

const money = (value) =>
  Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;

const PAYMENT_METHODS = new Set([
  "CASH",
  "CARD",
  "SCAN",
  "POINTS",
  "DEPOSIT",
  "CHEQUE",
  "BANK",
  "BKASH",
  "NAGAD",
  "ROCKET",
  "PAYPAL",
  "STRIPE",
  "GIFT_CARD",
  "MULTIPLE",
]);

const POSTED_PAYMENT_STATUSES = ["PAID", "PARTIAL", "REFUNDED"];
const POSTED_SALE_STATUSES = ["COMPLETED", "PARTIALLY_RETURNED", "RETURNED"];
const POSTED_PURCHASE_STATUSES = ["RECEIVED", "PARTIALLY_RETURNED", "RETURNED"];

const createHttpError = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

const normalizePartyType = (value) => {
  const normalized = String(value || "").trim().toUpperCase();
  if (!["CUSTOMER", "SUPPLIER"].includes(normalized)) {
    throw createHttpError(400, "partyType must be CUSTOMER or SUPPLIER");
  }
  return normalized;
};

const normalizeSettlementType = (value) => {
  const normalized = String(value || "").trim().toUpperCase();
  const valid = [
    "CUSTOMER_RECEIPT",
    "CUSTOMER_REFUND",
    "SUPPLIER_PAYMENT",
    "SUPPLIER_REFUND",
    "ADJUSTMENT",
  ];
  if (!valid.includes(normalized)) {
    throw createHttpError(400, "Settlement type is invalid");
  }
  return normalized;
};

const normalizePaymentMethod = (value) => {
  const normalized = String(value || "CASH")
    .trim()
    .toUpperCase()
    .replace(/\s+/g, "_");
  if (!PAYMENT_METHODS.has(normalized)) {
    throw createHttpError(400, "Payment method is invalid");
  }
  return normalized;
};

const normalizeDate = (value, { endOfDay = false } = {}) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw createHttpError(400, "Date is invalid");
  if (endOfDay) date.setHours(23, 59, 59, 999);
  return date;
};

const canonicalize = (value) => {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (!value || typeof value !== "object") return value;
  return Object.keys(value)
    .sort()
    .reduce((result, key) => {
      result[key] = canonicalize(value[key]);
      return result;
    }, {});
};

const makeRequestHash = (payload) =>
  crypto
    .createHash("sha256")
    .update(JSON.stringify(canonicalize(payload)))
    .digest("hex");

const runSerializable = async (work) => {
  let lastError;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: "Serializable",
        maxWait: 5000,
        timeout: 20000,
      });
    } catch (error) {
      lastError = error;
      if (error?.code !== "P2034" || attempt === 2) throw error;
    }
  }
  throw lastError;
};

const getParty = async (client, { companyId, partyType, partyId }) => {
  const select = {
    id: true,
    code: true,
    name: true,
    email: true,
    phone: true,
    openingBalance: true,
    creditLimit: true,
    paymentTermsDays: true,
    status: true,
    createdAt: true,
  };

  const party =
    partyType === "CUSTOMER"
      ? await client.customer.findFirst({ where: { id: partyId, companyId }, select })
      : await client.supplier.findFirst({ where: { id: partyId, companyId }, select });

  if (!party) throw createHttpError(404, `${partyType === "CUSTOMER" ? "Customer" : "Supplier"} not found`);
  return party;
};

const eventRow = ({ id, date, type, reference, description, impact, sourceType, sourceId, meta = {} }) => {
  const normalizedImpact = money(impact);
  return {
    id,
    date,
    type,
    reference: reference || "-",
    description,
    debit: normalizedImpact > 0 ? normalizedImpact : 0,
    credit: normalizedImpact < 0 ? money(Math.abs(normalizedImpact)) : 0,
    impact: normalizedImpact,
    sourceType,
    sourceId,
    meta,
  };
};

const loadCustomerEvents = async (companyId, customerId, party, client = prisma) => {
  const [sales, returns, payments, settlements] = await Promise.all([
    client.sale.findMany({
      where: { companyId, customerId, status: { in: POSTED_SALE_STATUSES } },
      select: {
        id: true,
        invoiceNo: true,
        transactionNo: true,
        originalGrandTotal: true,
        grandTotal: true,
        dueDate: true,
        createdAt: true,
      },
    }),
    client.saleReturn.findMany({
      where: { companyId, sale: { customerId } },
      select: {
        id: true,
        type: true,
        returnAmount: true,
        exchangeAmount: true,
        reason: true,
        createdAt: true,
        sale: { select: { invoiceNo: true } },
      },
    }),
    client.payment.findMany({
      where: {
        companyId,
        partySettlementId: null,
        status: { in: POSTED_PAYMENT_STATUSES },
        sale: { customerId },
      },
      select: {
        id: true,
        direction: true,
        paymentMethod: true,
        amount: true,
        referenceNo: true,
        paidAt: true,
        sale: { select: { id: true, invoiceNo: true } },
      },
    }),
    client.partySettlement.findMany({
      where: { companyId, customerId },
      select: {
        id: true,
        type: true,
        amount: true,
        impact: true,
        appliedAmount: true,
        unappliedAmount: true,
        paymentMethod: true,
        referenceNo: true,
        note: true,
        effectiveAt: true,
      },
    }),
  ]);

  const events = [
    eventRow({
      id: `opening-${party.id}`,
      date: party.createdAt,
      type: "OPENING_BALANCE",
      reference: party.code,
      description: "Opening balance",
      impact: party.openingBalance,
      sourceType: "Customer",
      sourceId: party.id,
    }),
  ];

  for (const sale of sales) {
    events.push(
      eventRow({
        id: `sale-${sale.id}`,
        date: sale.createdAt,
        type: "SALE_INVOICE",
        reference: sale.invoiceNo,
        description: "Sale invoice",
        impact: sale.originalGrandTotal ?? sale.grandTotal,
        sourceType: "Sale",
        sourceId: sale.id,
        meta: { dueDate: sale.dueDate, transactionNo: sale.transactionNo },
      })
    );
  }

  for (const row of returns) {
    const impact = money(Number(row.exchangeAmount || 0) - Number(row.returnAmount || 0));
    events.push(
      eventRow({
        id: `sale-return-${row.id}`,
        date: row.createdAt,
        type: row.type === "EXCHANGE" ? "SALE_EXCHANGE" : "SALE_RETURN",
        reference: row.sale?.invoiceNo,
        description: row.reason || (row.type === "EXCHANGE" ? "Product exchange" : "Sale return"),
        impact,
        sourceType: "SaleReturn",
        sourceId: row.id,
      })
    );
  }

  for (const payment of payments) {
    const impact = payment.direction === "REFUND" ? Number(payment.amount) : -Number(payment.amount);
    events.push(
      eventRow({
        id: `payment-${payment.id}`,
        date: payment.paidAt,
        type: payment.direction === "REFUND" ? "CUSTOMER_REFUND" : "CUSTOMER_PAYMENT",
        reference: payment.referenceNo || payment.sale?.invoiceNo,
        description: `${payment.paymentMethod} ${payment.direction === "REFUND" ? "refund" : "payment"}`,
        impact,
        sourceType: "Payment",
        sourceId: payment.id,
        meta: { saleId: payment.sale?.id || null },
      })
    );
  }

  for (const settlement of settlements) {
    events.push(
      eventRow({
        id: `settlement-${settlement.id}`,
        date: settlement.effectiveAt,
        type: settlement.type,
        reference: settlement.referenceNo,
        description: settlement.note || settlement.type.replaceAll("_", " ").toLowerCase(),
        impact: settlement.impact,
        sourceType: "PartySettlement",
        sourceId: settlement.id,
        meta: {
          amount: money(settlement.amount),
          appliedAmount: money(settlement.appliedAmount),
          unappliedAmount: money(settlement.unappliedAmount),
          paymentMethod: settlement.paymentMethod,
        },
      })
    );
  }

  return events;
};

const loadSupplierEvents = async (companyId, supplierId, party, client = prisma) => {
  const [purchases, returns, payments, settlements] = await Promise.all([
    client.purchase.findMany({
      where: { companyId, supplierId, status: { in: POSTED_PURCHASE_STATUSES } },
      select: {
        id: true,
        referenceNo: true,
        originalTotalAmount: true,
        totalAmount: true,
        dueDate: true,
        createdAt: true,
      },
    }),
    client.purchaseReturn.findMany({
      where: { companyId, supplierId, status: "COMPLETED" },
      select: {
        id: true,
        returnNo: true,
        refundAmount: true,
        reason: true,
        completedAt: true,
        createdAt: true,
        purchase: { select: { referenceNo: true } },
      },
    }),
    client.payment.findMany({
      where: {
        companyId,
        partySettlementId: null,
        status: { in: POSTED_PAYMENT_STATUSES },
        purchase: { supplierId },
      },
      select: {
        id: true,
        direction: true,
        paymentMethod: true,
        amount: true,
        referenceNo: true,
        paidAt: true,
        purchase: { select: { id: true, referenceNo: true } },
      },
    }),
    client.partySettlement.findMany({
      where: { companyId, supplierId },
      select: {
        id: true,
        type: true,
        amount: true,
        impact: true,
        appliedAmount: true,
        unappliedAmount: true,
        paymentMethod: true,
        referenceNo: true,
        note: true,
        effectiveAt: true,
      },
    }),
  ]);

  const events = [
    eventRow({
      id: `opening-${party.id}`,
      date: party.createdAt,
      type: "OPENING_BALANCE",
      reference: party.code,
      description: "Opening balance",
      impact: party.openingBalance,
      sourceType: "Supplier",
      sourceId: party.id,
    }),
  ];

  for (const purchase of purchases) {
    events.push(
      eventRow({
        id: `purchase-${purchase.id}`,
        date: purchase.createdAt,
        type: "PURCHASE_BILL",
        reference: purchase.referenceNo,
        description: "Purchase bill",
        impact: purchase.originalTotalAmount ?? purchase.totalAmount,
        sourceType: "Purchase",
        sourceId: purchase.id,
        meta: { dueDate: purchase.dueDate },
      })
    );
  }

  for (const row of returns) {
    events.push(
      eventRow({
        id: `purchase-return-${row.id}`,
        date: row.completedAt || row.createdAt,
        type: "PURCHASE_RETURN",
        reference: row.returnNo || row.purchase?.referenceNo,
        description: row.reason || "Purchase return",
        impact: -Number(row.refundAmount || 0),
        sourceType: "PurchaseReturn",
        sourceId: row.id,
      })
    );
  }

  for (const payment of payments) {
    const impact = payment.direction === "REFUND" ? Number(payment.amount) : -Number(payment.amount);
    events.push(
      eventRow({
        id: `payment-${payment.id}`,
        date: payment.paidAt,
        type: payment.direction === "REFUND" ? "SUPPLIER_REFUND" : "SUPPLIER_PAYMENT",
        reference: payment.referenceNo || payment.purchase?.referenceNo,
        description: `${payment.paymentMethod} ${payment.direction === "REFUND" ? "refund" : "payment"}`,
        impact,
        sourceType: "Payment",
        sourceId: payment.id,
        meta: { purchaseId: payment.purchase?.id || null },
      })
    );
  }

  for (const settlement of settlements) {
    events.push(
      eventRow({
        id: `settlement-${settlement.id}`,
        date: settlement.effectiveAt,
        type: settlement.type,
        reference: settlement.referenceNo,
        description: settlement.note || settlement.type.replaceAll("_", " ").toLowerCase(),
        impact: settlement.impact,
        sourceType: "PartySettlement",
        sourceId: settlement.id,
        meta: {
          amount: money(settlement.amount),
          appliedAmount: money(settlement.appliedAmount),
          unappliedAmount: money(settlement.unappliedAmount),
          paymentMethod: settlement.paymentMethod,
        },
      })
    );
  }

  return events;
};

const loadAging = async ({ companyId, partyType, partyId, paymentTermsDays }) => {
  const rows =
    partyType === "CUSTOMER"
      ? await prisma.sale.findMany({
          where: {
            companyId,
            customerId: partyId,
            status: { in: POSTED_SALE_STATUSES },
            dueAmount: { gt: 0 },
          },
          select: { dueAmount: true, dueDate: true, createdAt: true },
        })
      : await prisma.purchase.findMany({
          where: {
            companyId,
            supplierId: partyId,
            status: { in: POSTED_PURCHASE_STATUSES },
            dueAmount: { gt: 0 },
          },
          select: { dueAmount: true, dueDate: true, createdAt: true },
        });

  const aging = { notDue: 0, bucket0To30: 0, bucket31To60: 0, bucket61To90: 0, bucket90Plus: 0 };
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  for (const row of rows) {
    const due = row.dueDate ? new Date(row.dueDate) : new Date(row.createdAt);
    if (!row.dueDate && Number(paymentTermsDays || 0) > 0) {
      due.setDate(due.getDate() + Number(paymentTermsDays || 0));
    }
    due.setHours(0, 0, 0, 0);
    const days = Math.floor((today.getTime() - due.getTime()) / 86400000);
    const amount = Number(row.dueAmount || 0);
    if (days < 0) aging.notDue += amount;
    else if (days <= 30) aging.bucket0To30 += amount;
    else if (days <= 60) aging.bucket31To60 += amount;
    else if (days <= 90) aging.bucket61To90 += amount;
    else aging.bucket90Plus += amount;
  }

  return Object.fromEntries(Object.entries(aging).map(([key, value]) => [key, money(value)]));
};

const getStatementData = async ({
  companyId,
  partyType: rawPartyType,
  partyId,
  startDate,
  endDate,
  transactionType,
  page = 1,
  limit = 50,
}) => {
  const partyType = normalizePartyType(rawPartyType);
  const party = await getParty(prisma, { companyId, partyType, partyId });
  const events =
    partyType === "CUSTOMER"
      ? await loadCustomerEvents(companyId, partyId, party)
      : await loadSupplierEvents(companyId, partyId, party);

  events.sort((a, b) => {
    const dateOrder = new Date(a.date).getTime() - new Date(b.date).getTime();
    return dateOrder || String(a.id).localeCompare(String(b.id));
  });

  let runningBalance = 0;
  const withRunning = events.map((event) => {
    runningBalance = money(runningBalance + event.impact);
    return { ...event, runningBalance };
  });

  const start = normalizeDate(startDate);
  const end = normalizeDate(endDate, { endOfDay: true });
  const openingAtStart = money(
    withRunning
      .filter((event) => start && new Date(event.date) < start)
      .reduce((sum, event) => sum + event.impact, 0)
  );

  const dateFiltered = withRunning.filter((event) => {
    const date = new Date(event.date);
    if (start && date < start) return false;
    if (end && date > end) return false;
    return true;
  });
  const typeFilter = String(transactionType || "").trim().toUpperCase();
  const filtered = typeFilter && typeFilter !== "ALL"
    ? dateFiltered.filter((event) => event.type === typeFilter)
    : dateFiltered;

  const safePage = Math.max(Number(page || 1), 1);
  const safeLimit = Math.min(Math.max(Number(limit || 50), 1), 200);
  const total = filtered.length;
  const items = filtered.slice((safePage - 1) * safeLimit, safePage * safeLimit);
  const asOfEvents = end ? withRunning.filter((event) => new Date(event.date) <= end) : withRunning;
  const currentBalance = money(asOfEvents.reduce((sum, event) => sum + event.impact, 0));
  const periodDebit = money(dateFiltered.reduce((sum, event) => sum + event.debit, 0));
  const periodCredit = money(dateFiltered.reduce((sum, event) => sum + event.credit, 0));
  const aging = await loadAging({
    companyId,
    partyType,
    partyId,
    paymentTermsDays: party.paymentTermsDays,
  });
  const outstanding = Math.max(currentBalance, 0);
  const advance = Math.max(-currentBalance, 0);
  const creditLimit = party.creditLimit === null ? null : money(party.creditLimit);

  return {
    party: {
      ...party,
      openingBalance: money(party.openingBalance),
      creditLimit,
    },
    items,
    summary: {
      openingAtStart,
      periodDebit,
      periodCredit,
      currentBalance,
      outstanding: money(outstanding),
      advance: money(advance),
      creditLimit,
      availableCredit: creditLimit === null ? null : money(Math.max(creditLimit - outstanding, 0)),
      creditLimitExceeded: creditLimit !== null && outstanding > creditLimit,
      overdue: money(aging.bucket0To30 + aging.bucket31To60 + aging.bucket61To90 + aging.bucket90Plus),
      aging,
    },
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
};

const getLedgerOptionsData = async (companyId, { customers: canViewCustomers, suppliers: canViewSuppliers } = {}) => {
  const select = {
    id: true,
    code: true,
    name: true,
    openingBalance: true,
    creditLimit: true,
    paymentTermsDays: true,
    status: true,
  };
  const [customers, suppliers] = await Promise.all([
    canViewCustomers ? prisma.customer.findMany({ where: { companyId }, select, orderBy: { name: "asc" } }) : [],
    canViewSuppliers ? prisma.supplier.findMany({ where: { companyId }, select, orderBy: { name: "asc" } }) : [],
  ]);
  const normalize = (row) => ({
    ...row,
    openingBalance: money(row.openingBalance),
    creditLimit: row.creditLimit === null ? null : money(row.creditLimit),
  });
  return {
    customers: customers.map(normalize),
    suppliers: suppliers.map(normalize),
    paymentMethods: [...PAYMENT_METHODS].filter((method) => method !== "MULTIPLE"),
    transactionTypes: [
      "OPENING_BALANCE",
      "SALE_INVOICE",
      "PURCHASE_BILL",
      "SALE_RETURN",
      "SALE_EXCHANGE",
      "PURCHASE_RETURN",
      "CUSTOMER_PAYMENT",
      "CUSTOMER_RECEIPT",
      "CUSTOMER_REFUND",
      "SUPPLIER_PAYMENT",
      "SUPPLIER_REFUND",
      "ADJUSTMENT",
    ],
  };
};

const getPartiesData = async ({ companyId, partyType: rawPartyType, search = "", status, page = 1, limit = 10 }) => {
  const partyType = normalizePartyType(rawPartyType);
  const safePage = Math.max(Number(page || 1), 1);
  const safeLimit = Math.min(Math.max(Number(limit || 10), 1), 100);
  const where = {
    companyId,
    ...(status !== undefined && status !== "all" && {
      status: String(status).toLowerCase() === "true" || String(status).toUpperCase() === "ACTIVE",
    }),
    ...(String(search || "").trim() && {
      OR: [
        { code: { contains: String(search).trim(), mode: "insensitive" } },
        { name: { contains: String(search).trim(), mode: "insensitive" } },
        { phone: { contains: String(search).trim(), mode: "insensitive" } },
        { email: { contains: String(search).trim(), mode: "insensitive" } },
      ],
    }),
  };
  const client = partyType === "CUSTOMER" ? prisma.customer : prisma.supplier;
  const [rows, total] = await Promise.all([
    client.findMany({
      where,
      skip: (safePage - 1) * safeLimit,
      take: safeLimit,
      orderBy: { name: "asc" },
      select: {
        id: true,
        code: true,
        name: true,
        email: true,
        phone: true,
        openingBalance: true,
        creditLimit: true,
        paymentTermsDays: true,
        status: true,
      },
    }),
    client.count({ where }),
  ]);

  const parties = await Promise.all(
    rows.map(async (row) => {
      const statement = await getStatementData({ companyId, partyType, partyId: row.id, page: 1, limit: 1 });
      return { ...row, ...statement.summary };
    })
  );

  return {
    parties,
    pagination: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
    pageSummary: {
      outstanding: money(parties.reduce((sum, row) => sum + Number(row.outstanding || 0), 0)),
      advance: money(parties.reduce((sum, row) => sum + Number(row.advance || 0), 0)),
      overdue: money(parties.reduce((sum, row) => sum + Number(row.overdue || 0), 0)),
      creditLimitExceeded: parties.filter((row) => row.creditLimitExceeded).length,
    },
  };
};

const normalizeAllocations = (allocations, partyType) => {
  if (allocations === undefined || allocations === null) return [];
  if (!Array.isArray(allocations)) {
    throw createHttpError(400, "allocations must be an array");
  }
  const key = partyType === "CUSTOMER" ? "saleId" : "purchaseId";
  const map = new Map();
  for (const raw of allocations) {
    const documentId = String(raw?.[key] || raw?.documentId || "").trim();
    const amount = money(raw?.amount);
    if (!documentId) throw createHttpError(400, `${key} is required for every allocation`);
    if (!Number.isFinite(amount) || amount <= 0) {
      throw createHttpError(400, "Every allocation amount must be greater than zero");
    }
    map.set(documentId, money((map.get(documentId) || 0) + amount));
  }
  return [...map.entries()]
    .map(([documentId, amount]) => ({ [key]: documentId, amount }))
    .sort((a, b) => String(a[key]).localeCompare(String(b[key])));
};

const settlementImpact = ({ partyType, type, amount, adjustmentImpact }) => {
  if (type === "ADJUSTMENT") {
    const impact = money(adjustmentImpact);
    if (!Number.isFinite(impact) || impact === 0) {
      throw createHttpError(400, "A non-zero adjustmentImpact is required");
    }
    return impact;
  }
  if (partyType === "CUSTOMER") {
    if (type === "CUSTOMER_RECEIPT") return -amount;
    if (type === "CUSTOMER_REFUND") return amount;
  } else {
    if (type === "SUPPLIER_PAYMENT") return -amount;
    if (type === "SUPPLIER_REFUND") return amount;
  }
  throw createHttpError(400, "Settlement type does not match the selected party type");
};

const SETTLEMENT_INCLUDE = {
  customer: { select: { id: true, code: true, name: true } },
  supplier: { select: { id: true, code: true, name: true } },
  createdBy: { select: { id: true, fullName: true, email: true } },
  allocations: true,
  payments: true,
};

const createSettlement = async ({ companyId, userId, payload }) => {
  const partyType = normalizePartyType(payload.partyType);
  const partyId = String(payload.partyId || payload.customerId || payload.supplierId || "").trim();
  if (!partyId) throw createHttpError(400, "partyId is required");
  const type = normalizeSettlementType(payload.type);
  const rawAmount = money(payload.amount);
  const impact = settlementImpact({
    partyType,
    type,
    amount: rawAmount,
    adjustmentImpact: payload.adjustmentImpact,
  });
  const amount = type === "ADJUSTMENT" ? money(Math.abs(impact)) : rawAmount;
  if (!Number.isFinite(amount) || amount <= 0) throw createHttpError(400, "Amount must be greater than zero");
  const paymentMethod = type === "ADJUSTMENT" ? null : normalizePaymentMethod(payload.paymentMethod);
  const requestId = String(payload.requestId || "").trim();
  if (requestId.length < 8 || requestId.length > 120) {
    throw createHttpError(400, "A valid requestId is required");
  }
  const requestedEffectiveAt = normalizeDate(payload.effectiveAt);
  const effectiveAt = requestedEffectiveAt || new Date();
  await accounting.assertPeriodEditable({ companyId, entryDate: effectiveAt });
  const allocatable =
    (partyType === "CUSTOMER" && type === "CUSTOMER_RECEIPT") ||
    (partyType === "SUPPLIER" && type === "SUPPLIER_PAYMENT");
  const autoAllocate = allocatable ? payload.autoAllocate !== false : false;
  const allocations = normalizeAllocations(payload.allocations, partyType);
  if (!allocatable && allocations.length > 0) {
    throw createHttpError(400, "Allocations are only allowed for customer receipts and supplier payments");
  }
  const requestedAllocationTotal = money(
    allocations.reduce((sum, row) => sum + Number(row.amount || 0), 0)
  );
  if (requestedAllocationTotal > amount) {
    throw createHttpError(400, "Allocation total cannot exceed the settlement amount");
  }
  const requestHash = makeRequestHash({
    partyType,
    partyId,
    type,
    amount,
    impact,
    paymentMethod,
    referenceNo: String(payload.referenceNo || "").trim() || null,
    note: String(payload.note || "").trim() || null,
    effectiveAt: requestedEffectiveAt ? requestedEffectiveAt.toISOString() : null,
    autoAllocate,
    allocations,
  });

  try {
    return await runSerializable(async (tx) => {
      const duplicate = await tx.partySettlement.findFirst({
        where: { companyId, requestId },
        include: SETTLEMENT_INCLUDE,
      });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) {
          throw createHttpError(409, "This requestId was already used for a different settlement");
        }
        return { settlement: duplicate, duplicate: true };
      }

      const party = await getParty(tx, { companyId, partyType, partyId });
      const isRefund =
        (partyType === "CUSTOMER" && type === "CUSTOMER_REFUND") ||
        (partyType === "SUPPLIER" && type === "SUPPLIER_REFUND");
      if (isRefund) {
        const currentEvents =
          partyType === "CUSTOMER"
            ? await loadCustomerEvents(companyId, partyId, party, tx)
            : await loadSupplierEvents(companyId, partyId, party, tx);
        const currentBalance = money(
          currentEvents.reduce((sum, event) => sum + Number(event.impact || 0), 0)
        );
        const refundableCredit = money(Math.max(-currentBalance, 0));
        if (amount > refundableCredit) {
          throw createHttpError(
            409,
            `Refund exceeds the available advance/credit of ${refundableCredit.toFixed(2)}`
          );
        }
      }
      const settlement = await tx.partySettlement.create({
        data: {
          companyId,
          partyType,
          customerId: partyType === "CUSTOMER" ? partyId : null,
          supplierId: partyType === "SUPPLIER" ? partyId : null,
          requestId,
          requestHash,
          type,
          amount,
          impact,
          paymentMethod,
          referenceNo: String(payload.referenceNo || "").trim() || null,
          note: String(payload.note || "").trim() || null,
          effectiveAt,
          createdById: userId || null,
        },
      });

      let remaining = amount;
      let appliedAmount = 0;
      const explicitIds = allocations.map((row) => row[partyType === "CUSTOMER" ? "saleId" : "purchaseId"]);
      let documents = [];

      if (allocatable && (autoAllocate || allocations.length)) {
        documents =
          partyType === "CUSTOMER"
            ? await tx.sale.findMany({
                where: {
                  companyId,
                  customerId: partyId,
                  status: { in: POSTED_SALE_STATUSES },
                  dueAmount: { gt: 0 },
                  ...(explicitIds.length && { id: { in: explicitIds } }),
                },
                select: { id: true, invoiceNo: true, dueAmount: true, paidAmount: true, updatedAt: true, createdAt: true, dueDate: true },
                orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
              })
            : await tx.purchase.findMany({
                where: {
                  companyId,
                  supplierId: partyId,
                  status: { in: POSTED_PURCHASE_STATUSES },
                  dueAmount: { gt: 0 },
                  ...(explicitIds.length && { id: { in: explicitIds } }),
                },
                select: { id: true, referenceNo: true, dueAmount: true, paidAmount: true, updatedAt: true, createdAt: true, dueDate: true },
                orderBy: [{ dueDate: "asc" }, { createdAt: "asc" }],
              });

        if (explicitIds.length && documents.length !== explicitIds.length) {
          throw createHttpError(409, "One or more selected invoices are invalid or no longer have due balance");
        }
      }

      const explicitById = new Map(
        allocations.map((row) => [row[partyType === "CUSTOMER" ? "saleId" : "purchaseId"], row.amount])
      );

      for (const document of documents) {
        if (remaining <= 0) break;
        const requested = explicitIds.length ? Number(explicitById.get(document.id) || 0) : remaining;
        const documentDue = money(document.dueAmount);
        if (explicitIds.length && requested > documentDue) {
          throw createHttpError(
            409,
            `Allocated amount exceeds the current due balance for ${document.invoiceNo || document.referenceNo || "the selected invoice"}`
          );
        }
        const applyAmount = money(Math.min(requested, remaining, documentDue));
        if (applyAmount <= 0) continue;

        const updated =
          partyType === "CUSTOMER"
            ? await tx.sale.updateMany({
                where: { id: document.id, companyId, dueAmount: document.dueAmount, updatedAt: document.updatedAt },
                data: { paidAmount: { increment: applyAmount }, dueAmount: { decrement: applyAmount } },
              })
            : await tx.purchase.updateMany({
                where: { id: document.id, companyId, dueAmount: document.dueAmount, updatedAt: document.updatedAt },
                data: { paidAmount: { increment: applyAmount }, dueAmount: { decrement: applyAmount } },
              });
        if (updated.count !== 1) throw createHttpError(409, "An invoice changed while the settlement was being applied");

        await tx.partySettlementAllocation.create({
          data: {
            settlementId: settlement.id,
            saleId: partyType === "CUSTOMER" ? document.id : null,
            purchaseId: partyType === "SUPPLIER" ? document.id : null,
            amount: applyAmount,
          },
        });
        await tx.payment.create({
          data: {
            companyId,
            saleId: partyType === "CUSTOMER" ? document.id : null,
            purchaseId: partyType === "SUPPLIER" ? document.id : null,
            partySettlementId: settlement.id,
            paymentMethod,
            direction: "PAYMENT",
            amount: applyAmount,
            referenceNo: String(payload.referenceNo || "").trim() || `SETTLEMENT-${settlement.id}`,
            status: "PAID",
            paidAt: effectiveAt,
          },
        });
        appliedAmount = money(appliedAmount + applyAmount);
        remaining = money(remaining - applyAmount);
      }

      if (allocatable && remaining > 0) {
        await tx.payment.create({
          data: {
            companyId,
            partySettlementId: settlement.id,
            paymentMethod,
            direction: "PAYMENT",
            amount: remaining,
            referenceNo: String(payload.referenceNo || "").trim() || `ADVANCE-${settlement.id}`,
            status: "PAID",
            paidAt: effectiveAt,
          },
        });
      } else if (!allocatable && type !== "ADJUSTMENT") {
        await tx.payment.create({
          data: {
            companyId,
            partySettlementId: settlement.id,
            paymentMethod,
            direction: "REFUND",
            amount,
            referenceNo: String(payload.referenceNo || "").trim() || `REFUND-${settlement.id}`,
            status: "REFUNDED",
            paidAt: effectiveAt,
          },
        });
      }

      await tx.partySettlement.update({
        where: { id: settlement.id },
        data: {
          appliedAmount,
          unappliedAmount: allocatable ? remaining : 0,
        },
      });

      await tx.auditLog.create({
        data: {
          companyId,
          userId: userId || null,
          module: "finance",
          action: "PARTY_SETTLEMENT_CREATED",
          method: "POST",
          path: "/ledgers/settlements",
          status: "SUCCESS",
          statusCode: 201,
          entityType: "PartySettlement",
          entityId: settlement.id,
          description: `${type.replaceAll("_", " ")} recorded for ${partyType.toLowerCase()}`,
          metadata: {
            requestId,
            partyType,
            partyId,
            type,
            amount,
            impact,
            appliedAmount,
            unappliedAmount: allocatable ? remaining : 0,
            paymentMethod,
            allocationCount: documents.length,
          },
        },
      });

      const completed = await tx.partySettlement.findUnique({
        where: { id: settlement.id },
        include: SETTLEMENT_INCLUDE,
      });
      return { settlement: completed, duplicate: false };
    });
  } catch (error) {
    if (error?.code === "P2002") {
      const duplicate = await prisma.partySettlement.findFirst({
        where: { companyId, requestId },
        include: SETTLEMENT_INCLUDE,
      });
      if (duplicate) {
        if (duplicate.requestHash !== requestHash) {
          throw createHttpError(409, "This requestId was already used for a different settlement");
        }
        return { settlement: duplicate, duplicate: true };
      }
    }
    throw error;
  }
};

module.exports = {
  money,
  normalizePartyType,
  normalizeSettlementType,
  makeRequestHash,
  settlementImpact,
  getLedgerOptionsData,
  getPartiesData,
  getStatementData,
  createSettlement,
};
