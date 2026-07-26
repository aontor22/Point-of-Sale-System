const prisma = require("../config/prisma");
const { createSystemNotification } = require("../utils/notification");
const {
  getSettingsBundle,
  toBoolean,
} = require("../utils/settingsPolicy");

const MUTATION_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const SKIP_PREFIXES = ["/api/auth", "/api/docs", "/api/health"];

const toNumber = (value) => Number(value || 0);

const toTitleCase = (value = "") =>
  String(value || "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());

const formatAmount = (value) => {
  const amount = toNumber(value);
  return Number.isFinite(amount) ? amount.toFixed(2) : "0.00";
};

const formatDate = (value) => {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

const extractPathParts = (req) => {
  const urlPath = String(req.originalUrl || req.url || "").split("?")[0];
  return urlPath.replace(/^\/api\/?/, "").split("/").filter(Boolean);
};

const getData = (body) => body?.data || {};

const createImportantNotification = async (req, payload = {}) => {
  if (!payload?.title) return null;

  return createSystemNotification(req, {
    userId: payload.userId === undefined ? null : payload.userId,
    title: payload.title,
    message: payload.message,
    type: payload.type || "INFO",
    link: payload.link || "/notifications",
    createdById: req.user?.id || null,
    dedupeMinutes: payload.dedupeMinutes || 0,
  });
};

const createManyImportantNotifications = async (req, payloads = []) => {
  for (const payload of payloads.filter(Boolean)) {
    await createImportantNotification(req, payload);
  }
};

const collectProductIds = (req, body) => {
  const data = getData(body);
  const ids = new Set();

  const add = (value) => {
    if (value) ids.add(String(value));
  };

  add(data.product?.id);
  add(data.adjustment?.id);
  add(data.adjustment?.productId);
  add(data.transfer?.id);
  add(data.transfer?.productId);
  add(data.return?.productId);

  if (Array.isArray(data.sale?.items)) {
    data.sale.items.forEach((item) => add(item.productId || item.product?.id));
  }

  if (Array.isArray(data.purchase?.items)) {
    data.purchase.items.forEach((item) => add(item.productId || item.product?.id));
  }

  if (Array.isArray(req.body?.items)) {
    req.body.items.forEach((item) => add(item.productId));
  }

  add(req.body?.productId);

  return [...ids];
};

const buildStockNotifications = async (req, body) => {
  const productIds = collectProductIds(req, body);
  if (!productIds.length || !req.user?.companyId) return [];

  const products = await prisma.product.findMany({
    where: {
      id: { in: productIds },
      companyId: req.user.companyId,
      status: true,
    },
    select: {
      id: true,
      name: true,
      sku: true,
      quantity: true,
      quantityAlert: true,
    },
  });

  return products
    .map((product) => {
      const quantity = toNumber(product.quantity);
      const alertQty = toNumber(product.quantityAlert);
      const code = product.sku ? ` (${product.sku})` : "";

      if (quantity <= 0) {
        return {
          title: `Stock out: ${product.name}`,
          message: `${product.name}${code} is out of stock. Current stock: ${quantity}.`,
          type: "ERROR",
          link: "/stock/manage",
          dedupeMinutes: 720,
        };
      }

      if (alertQty > 0 && quantity <= alertQty) {
        return {
          title: `Low stock: ${product.name}`,
          message: `${product.name}${code} has only ${quantity} left. Alert level: ${alertQty}.`,
          type: "WARNING",
          link: "/stock/manage",
          dedupeMinutes: 720,
        };
      }

      return null;
    })
    .filter(Boolean);
};

const buildExpiryNotifications = (body) => {
  const product = getData(body).product;
  if (!product?.expiryDate) return [];

  const expiryDate = new Date(product.expiryDate);
  if (Number.isNaN(expiryDate.getTime())) return [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const daysLeft = Math.ceil((expiryDate.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) {
    return [
      {
        title: `Expired product: ${product.name}`,
        message: `${product.name}${product.sku ? ` (${product.sku})` : ""} expired on ${formatDate(product.expiryDate)}.`,
        type: "ERROR",
        link: "/products/expired",
        dedupeMinutes: 1440,
      },
    ];
  }

  if (daysLeft <= 30) {
    return [
      {
        title: `Product expiring soon: ${product.name}`,
        message: `${product.name}${product.sku ? ` (${product.sku})` : ""} will expire on ${formatDate(product.expiryDate)}.`,
        type: "WARNING",
        link: "/products/expired",
        dedupeMinutes: 1440,
      },
    ];
  }

  return [];
};

const buildProductImportNotifications = (body) => {
  const data = getData(body);
  if (data.imported === undefined && data.failed === undefined) return [];

  const imported = toNumber(data.imported);
  const failed = toNumber(data.failed);

  if (failed > 0) {
    return [
      {
        title: "Product import needs review",
        message: `${imported} product(s) imported, ${failed} row(s) failed. Please check failed rows.`,
        type: "WARNING",
        link: "/products",
        dedupeMinutes: 0,
      },
    ];
  }

  if (imported > 0) {
    return [
      {
        title: "Product import completed",
        message: `${imported} product(s) imported successfully.`,
        type: "SUCCESS",
        link: "/products",
        dedupeMinutes: 0,
      },
    ];
  }

  return [];
};

const buildSaleNotifications = (req, body) => {
  const parts = extractPathParts(req);
  const data = getData(body);
  const sale = data.sale;
  if (!sale) return [];

  const notifications = [];
  const invoice = sale.invoiceNo || sale.transactionNo || sale.id;
  const status = String(sale.status || req.body?.status || "").toUpperCase();
  const dueAmount = toNumber(sale.dueAmount);

  if (parts[0] === "pos" && parts[1] === "orders" && req.method === "POST") {
    notifications.push({
      title: status === "COMPLETED" ? "POS sale completed" : "POS order saved",
      message: `${invoice} total amount ${formatAmount(sale.grandTotal)}${dueAmount > 0 ? `, due ${formatAmount(dueAmount)}` : ""}.`,
      type: status === "COMPLETED" ? "SUCCESS" : "INFO",
      link: "/sales/sales/pos-orders",
      dedupeMinutes: 0,
    });
  }

  if (parts[0] === "sales" && req.method === "PATCH" && parts[2] === "status") {
    notifications.push({
      title: "Sale status changed",
      message: `${invoice} status changed to ${toTitleCase(status)}.`,
      type: ["RETURNED", "CANCELLED", "VOID"].includes(status) ? "WARNING" : "INFO",
      link: "/sales/sales/pos-orders",
      dedupeMinutes: 0,
    });
  }

  if (dueAmount > 0) {
    notifications.push({
      title: "Sale payment due",
      message: `${invoice} has due amount ${formatAmount(dueAmount)}.`,
      type: "WARNING",
      link: "/sales/sales/pos-orders",
      dedupeMinutes: 0,
    });
  }

  return notifications;
};

const buildPurchaseNotifications = (req, body) => {
  const parts = extractPathParts(req);
  const data = getData(body);
  const notifications = [];
  const purchase = data.purchase;
  const order = data.order;
  const purchaseReturn = data.return;

  if (purchase && ["POST", "PUT", "PATCH"].includes(req.method)) {
    const reference = purchase.referenceNo || purchase.id;
    const dueAmount = toNumber(purchase.dueAmount);
    const paymentStatus = String(purchase.payments?.[0]?.status || req.body?.paymentStatus || "").toUpperCase();

    if (dueAmount > 0 || ["PENDING", "PARTIAL", "OVERDUE"].includes(paymentStatus)) {
      notifications.push({
        title: "Purchase payment due",
        message: `${reference} has due amount ${formatAmount(dueAmount)}${purchase.dueDate ? `, due date ${formatDate(purchase.dueDate)}` : ""}.`,
        type: paymentStatus === "OVERDUE" ? "ERROR" : "WARNING",
        link: "/purchases/purchases",
        dedupeMinutes: 0,
      });
    }
  }

  if (order && parts[1] === "orders" && ["POST", "PUT", "PATCH"].includes(req.method)) {
    const priority = String(order.priority || "").toUpperCase();
    const status = String(order.status || "").toUpperCase();
    const expectedDelivery = order.expectedDelivery ? new Date(order.expectedDelivery) : null;
    const isDeliveryDue = expectedDelivery && !Number.isNaN(expectedDelivery.getTime()) && expectedDelivery.getTime() <= Date.now() + 2 * 24 * 60 * 60 * 1000;

    if (priority === "HIGH" || status === "PENDING_APPROVAL" || isDeliveryDue) {
      notifications.push({
        title: priority === "HIGH" ? "High priority purchase order" : "Purchase order needs attention",
        message: `${order.orderNo || order.id} is ${toTitleCase(status || priority)}${order.expectedDelivery ? `, expected ${formatDate(order.expectedDelivery)}` : ""}.`,
        type: priority === "HIGH" || isDeliveryDue ? "WARNING" : "INFO",
        link: "/purchases/purchases-order",
        dedupeMinutes: 0,
      });
    }
  }

  if (purchaseReturn && parts[1] === "returns" && ["POST", "PUT", "PATCH"].includes(req.method)) {
    const status = String(purchaseReturn.status || "PENDING").toUpperCase();
    notifications.push({
      title: "Purchase return updated",
      message: `${purchaseReturn.returnNo || purchaseReturn.id} return status is ${toTitleCase(status)}.`,
      type: status === "REJECTED" ? "ERROR" : status === "COMPLETED" ? "SUCCESS" : "WARNING",
      link: "/purchases/purchases-return",
      dedupeMinutes: 0,
    });
  }

  return notifications;
};

const buildAccessNotifications = (req, body) => {
  const parts = extractPathParts(req);
  const data = getData(body);
  const actor = req.user?.fullName || req.user?.email || "A user";

  if (parts[0] === "users") {
    const user = data.user || {};
    const targetName = user.fullName || user.email || req.body?.fullName || req.body?.email || "A user account";

    if (req.method === "POST") {
      return [
        {
          title: "New user account created",
          message: `${targetName} was created by ${actor}.`,
          type: "INFO",
          link: "/user/users",
          dedupeMinutes: 0,
        },
      ];
    }

    if (req.method === "PUT" || req.method === "PATCH") {
      const changedSecurityFields = ["roleId", "roleType", "status", "password", "email"].some((key) =>
        Object.prototype.hasOwnProperty.call(req.body || {}, key)
      );

      if (changedSecurityFields) {
        return [
          {
            title: "User access changed",
            message: `${targetName} account access/security information was updated by ${actor}.`,
            type: "WARNING",
            link: "/user/users",
            dedupeMinutes: 0,
          },
        ];
      }
    }

    if (req.method === "DELETE") {
      return [
        {
          title: "User account deactivated",
          message: `A user account was deactivated by ${actor}.`,
          type: "WARNING",
          link: "/user/users",
          dedupeMinutes: 0,
        },
      ];
    }
  }

  if (parts[0] === "roles") {
    const role = data.role || {};
    const roleName = role.name || req.body?.name || "Role";

    if (["POST", "PUT", "PATCH"].includes(req.method)) {
      return [
        {
          title: req.method === "POST" ? "New role created" : "Role permission changed",
          message: `${roleName} permissions/access were ${req.method === "POST" ? "created" : "updated"} by ${actor}.`,
          type: "WARNING",
          link: "/user/roles-permission",
          dedupeMinutes: 0,
        },
      ];
    }

    if (req.method === "DELETE") {
      return [
        {
          title: "Role deleted",
          message: `A role was deleted by ${actor}.`,
          type: "WARNING",
          link: "/user/roles-permission",
          dedupeMinutes: 0,
        },
      ];
    }
  }

  return [];
};

const isImportantEventRoute = (req) => {
  const parts = extractPathParts(req);
  const route = parts.join("/");

  if (parts[0] === "products" && ["POST", "PUT", "PATCH"].includes(req.method)) return true;
  if (route === "products/import" && req.method === "POST") return true;
  if (parts[0] === "stock" && ["POST", "PUT", "PATCH"].includes(req.method)) return true;
  if (route === "pos/orders" && req.method === "POST") return true;
  if (parts[0] === "sales" && req.method === "PATCH" && parts[2] === "status") return true;
  if (parts[0] === "purchases" && ["POST", "PUT", "PATCH"].includes(req.method)) return true;
  if (parts[0] === "users" && MUTATION_METHODS.has(req.method)) return true;
  if (parts[0] === "roles" && MUTATION_METHODS.has(req.method)) return true;

  return false;
};

const buildImportantNotifications = async (req, body) => {
  const parts = extractPathParts(req);
  let notifications = [];
  const preferences = await getSettingsBundle({
    companyId: req.user?.companyId,
    pages: [
      {
        name: "general",
        section: "general",
        page: "notifications",
        defaults: {
          lowStockAlert: true,
          saleAlert: true,
          purchaseAlert: true,
        },
      },
      {
        name: "push",
        section: "app",
        page: "push-notifications",
        defaults: {
          enablePush: true,
          notifyNewOrder: true,
          notifyPayments: true,
          notifyStock: true,
        },
      },
    ],
  });

  if (!toBoolean(preferences.push.enablePush, true)) return [];

  const stockEnabled =
    toBoolean(preferences.general.lowStockAlert, true) &&
    toBoolean(preferences.push.notifyStock, true);
  const saleEnabled = toBoolean(preferences.general.saleAlert, true);
  const purchaseEnabled = toBoolean(preferences.general.purchaseAlert, true);
  const orderEnabled = toBoolean(preferences.push.notifyNewOrder, true);
  const paymentEnabled = toBoolean(preferences.push.notifyPayments, true);

  if (parts[0] === "products" && stockEnabled) {
    notifications = notifications.concat(buildProductImportNotifications(body), buildExpiryNotifications(body));
  }

  if (stockEnabled && ["products", "stock", "pos", "purchases"].includes(parts[0])) {
    notifications = notifications.concat(await buildStockNotifications(req, body));
  }

  if (saleEnabled && (parts[0] === "pos" || parts[0] === "sales")) {
    const saleNotifications = buildSaleNotifications(req, body).filter((item) => {
      const isPaymentNotice = /payment|due/i.test(item.title);
      return isPaymentNotice ? paymentEnabled : orderEnabled;
    });
    notifications = notifications.concat(saleNotifications);
  }

  if (purchaseEnabled && parts[0] === "purchases") {
    const purchaseNotifications = buildPurchaseNotifications(req, body).filter((item) => {
      const isPaymentNotice = /payment|due/i.test(item.title);
      return isPaymentNotice ? paymentEnabled : orderEnabled;
    });
    notifications = notifications.concat(purchaseNotifications);
  }

  if (parts[0] === "users" || parts[0] === "roles") {
    notifications = notifications.concat(buildAccessNotifications(req, body));
  }

  return notifications;
};

const autoNotificationMiddleware = (req, res, next) => {
  const originalJson = res.json.bind(res);

  res.json = (body) => {
    const statusCode = res.statusCode || 200;
    const path = String(req.originalUrl || req.url || "").split("?")[0];
    const skipPath = SKIP_PREFIXES.some((prefix) => path.startsWith(prefix));

    if (
      MUTATION_METHODS.has(req.method) &&
      req.user?.id &&
      statusCode >= 200 &&
      statusCode < 300 &&
      body?.success !== false &&
      !skipPath &&
      isImportantEventRoute(req)
    ) {
      setImmediate(() => {
        buildImportantNotifications(req, body)
          .then((payloads) => createManyImportantNotifications(req, payloads))
          .catch((error) => {
            console.error("Important notification failed:", error.message);
          });
      });
    }

    return originalJson(body);
  };

  next();
};

module.exports = { autoNotificationMiddleware };
