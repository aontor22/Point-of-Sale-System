import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  createPosOrder,
  getPosOptions,
  getPosProducts,
  previewPosPromotions,
} from "@/services/posService";
import { resolveAssetUrl } from "@/lib/api";
import { appToast } from "@/components/ui/AppToast";
import { useCurrency } from "@/context/CurrencyContext";
import { can } from "@/utils/permissions";
import { createPrintPreviewWindow, printSaleDocument } from "@/lib/printTemplates";
import {
  clearPosCartDraft,
  getPosCartDraft,
  getPosOwner,
  samePosOwner,
  hasLegacyPosData,
  getQueuedPosOrderCount,
  isBrowserOnline,
  isNetworkError,
  makeClientOrderId,
  queuePosOrder,
  savePosCartDraft,
  syncQueuedPosOrders,
} from "@/lib/offlinePosQueue";

const DEFAULT_RUNTIME_SETTINGS = Object.freeze({
  tax: {
    enableTax: true,
    defaultTaxRate: 5,
    taxName: "VAT",
    taxInclusive: false,
  },
  paymentMethods: {
    cashPayment: true,
    cardPayment: true,
    mobileBanking: true,
    bankTransfer: true,
  },
  pos: {
    defaultPosMode: "POS 1",
    allowHoldBill: true,
    allowDiscountAtPos: true,
    requireCustomerForSale: false,
  },
  mobile: {
    mobileLogin: true,
    cameraScanner: true,
    mobileReceipt: true,
    mobileAppVersion: "1.0.0",
  },
  invoiceReceipt: {
    invoicePrefix: "INV",
    receiptPrefix: "RCPT",
    showTaxOnInvoice: true,
    receiptNote: "",
  },
  customFields: {
    enableCustomFields: false,
    invoiceCustomField: "",
  },
  printer: {
    paperSize: "80mm",
    defaultPrintTemplate: "Thermal Receipt",
    printCopies: 1,
    showQrOnPrint: true,
    autoPrintReceipt: false,
    printLogo: true,
  },
});

const PAYMENT_METHOD_OPTIONS = Object.freeze([
  { value: "CASH", label: "Cash", setting: "cashPayment" },
  { value: "CARD", label: "Card", setting: "cardPayment" },
  { value: "SCAN", label: "Scan", setting: "mobileBanking" },
  { value: "BKASH", label: "bKash", setting: "mobileBanking" },
  { value: "NAGAD", label: "Nagad", setting: "mobileBanking" },
  { value: "ROCKET", label: "Rocket", setting: "mobileBanking" },
  { value: "BANK", label: "Bank", setting: "bankTransfer" },
  { value: "CHEQUE", label: "Cheque", setting: "bankTransfer" },
  { value: "POINTS", label: "Points" },
  { value: "DEPOSIT", label: "Deposit" },
]);

const mergeRuntimePolicy = (settings = {}) => ({
  ...DEFAULT_RUNTIME_SETTINGS,
  ...settings,
  tax: { ...DEFAULT_RUNTIME_SETTINGS.tax, ...(settings.tax || {}) },
  paymentMethods: {
    ...DEFAULT_RUNTIME_SETTINGS.paymentMethods,
    ...(settings.paymentMethods || {}),
  },
  pos: { ...DEFAULT_RUNTIME_SETTINGS.pos, ...(settings.pos || {}) },
  mobile: { ...DEFAULT_RUNTIME_SETTINGS.mobile, ...(settings.mobile || {}) },
  invoiceReceipt: {
    ...DEFAULT_RUNTIME_SETTINGS.invoiceReceipt,
    ...(settings.invoiceReceipt || {}),
  },
  customFields: {
    ...DEFAULT_RUNTIME_SETTINGS.customFields,
    ...(settings.customFields || {}),
  },
  printer: {
    ...DEFAULT_RUNTIME_SETTINGS.printer,
    ...(settings.printer || {}),
  },
});

const isMobileDevice = () =>
  typeof navigator !== "undefined" &&
  /android|iphone|ipad|ipod|mobile|opera mini|iemobile/i.test(
    navigator.userAgent || ""
  );

const makeFallbackImage = (name = "Product") => {
  const label = encodeURIComponent(name.slice(0, 2).toUpperCase());

  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='180'%3E%3Crect width='240' height='180' rx='16' fill='%23eef2ff'/%3E%3Ccircle cx='120' cy='80' r='44' fill='%23dbeafe'/%3E%3Ctext x='50%25' y='50%25' dominant-baseline='middle' text-anchor='middle' font-size='38' font-family='Arial' font-weight='700' fill='%232563eb'%3E${label}%3C/text%3E%3C/svg%3E`;
};


const makeFallbackCategoryIcon = (name = "Category") => {
  const label = encodeURIComponent(String(name || "CA").slice(0, 2).toUpperCase());

  return `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='96' height='96'%3E%3Crect width='96' height='96' rx='22' fill='%23fff7ed'/%3E%3Ccircle cx='48' cy='48' r='25' fill='%23fed7aa'/%3E%3Ctext x='50%25' y='54%25' dominant-baseline='middle' text-anchor='middle' font-size='18' font-family='Arial' font-weight='700' fill='%23ea580c'%3E${label}%3C/text%3E%3C/svg%3E`;
};

const mapProduct = (item, formatMoney) => ({
  id: item.id,
  name: item.name || "-",
  sku: item.sku || "-",
  categoryId: item.categoryId || "",
  category: item.category?.name || "-",
  price: Number(item.price || 0),
  quantity: Number(item.quantity || 0),
  quantityText: `${Number(item.quantity || 0)} ${
    item.unit?.shortName || item.unit?.name || "Pcs"
  }`,
  priceText: formatMoney(Number(item.price || 0)),
  imageSrc: resolveAssetUrl(item.image || item.imageUrl || "", makeFallbackImage(item.name || "Product"), "products"),
  raw: item,
});

const getCartArray = (cart) => Object.values(cart);

const normalizeScanCode = (value) => String(value || "").trim().toLowerCase();

const LEGACY_SCAN_PREFIXES = new Set([
  "sku",
  "item",
  "itemcode",
  "code",
  "barcode",
  "product",
]);

const getScanCandidates = (value) => {
  const rawValue = String(value || "").trim();
  const candidates = [];

  const pushCandidate = (candidate) => {
    const nextValue = String(candidate || "").trim();
    if (nextValue && !candidates.includes(nextValue)) candidates.push(nextValue);
  };

  pushCandidate(rawValue);

  // Backward compatibility for labels generated by older versions such as
  // `SKU-ITM-50003` while avoiding unsafe generic prefix stripping.
  const legacyPrefixed = rawValue.match(/^([A-Za-z][A-Za-z0-9_-]{0,15})\s*[-:]\s*(.+)$/);
  if (legacyPrefixed && LEGACY_SCAN_PREFIXES.has(legacyPrefixed[1].toLowerCase())) {
    pushCandidate(legacyPrefixed[2]);
  }

  try {
    const parsed = JSON.parse(rawValue);

    if (parsed && typeof parsed === "object") {
      // Keep compatibility with QR labels printed by older releases. New QR labels
      // encode only one stable product identifier for faster camera recognition.
      pushCandidate(parsed.sku);
      pushCandidate(parsed.itemCode);
      pushCandidate(parsed.code);
      pushCandidate(parsed.barcode);
      pushCandidate(parsed.qrCode);
      pushCandidate(parsed.id);
    }
  } catch {
    // Normal barcode/SKU values are not JSON. Ignore parse errors safely.
  }

  return candidates;
};

const scanMatchesProduct = (product, scanCode) => {
  const code = normalizeScanCode(scanCode);
  const raw = product?.raw || product || {};

  if (!code) return false;

  return [
    product?.id,
    product?.sku,
    raw?.id,
    raw?.sku,
    raw?.itemCode,
    raw?.code,
    raw?.barcode,
    raw?.qrCode,
  ]
    .filter(Boolean)
    .some((value) => normalizeScanCode(value) === code);
};

const pickScannedProduct = (items = [], scanCode) => {
  if (!Array.isArray(items) || items.length === 0) return null;

  const candidates = getScanCandidates(scanCode);
  const exactMatch = items.find((item) =>
    candidates.some((candidate) => scanMatchesProduct(item, candidate))
  );

  if (exactMatch) return exactMatch;

  return items.length === 1 ? items[0] : null;
};

const canWritePosOrders = () => can("pos.view") && can("pos.create");

export function usePosRegister() {
  const [owner] = useState(getPosOwner);
  const ownerIsCurrent = useCallback(() => samePosOwner(owner, getPosOwner()), [owner]);
  const canWriteForOwner = useCallback(() => ownerIsCurrent() && canWritePosOrders(), [ownerIsCurrent]);
  const canCreateOrders = canWriteForOwner();
  const { formatMoney } = useCurrency();
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [applyingPromotion, setApplyingPromotion] = useState(false);
  const [syncingOfflineOrders, setSyncingOfflineOrders] = useState(false);
  const offlineSyncInFlight = useRef(false);
  const [isOnline, setIsOnline] = useState(() => isBrowserOnline());
  const [offlineQueueCount, setOfflineQueueCount] = useState(() => getQueuedPosOrderCount(owner));

  const [search, setSearch] = useState("");
  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);

  const [customers, setCustomers] = useState([]);
  const [stores, setStores] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [availableDiscounts, setAvailableDiscounts] = useState([]);
  const [runtimeSettings, setRuntimeSettings] = useState(DEFAULT_RUNTIME_SETTINGS);
  const [appliedPromotion, setAppliedPromotion] = useState(null);
  const [summary, setSummary] = useState({
    todaySales: 0,
    totalOrders: 0,
    lowStockCount: 0,
    lastCustomer: "Walk-in Customer",
  });

  const [customerId, setCustomerId] = useState("walk-in");
  const [storeId, setStoreId] = useState("all");
  const [warehouseId, setWarehouseId] = useState("all");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [orderType, setOrderType] = useState("SALE");
  const [invoiceCustomFieldValue, setInvoiceCustomFieldValue] = useState("");

  const [cart, setCart] = useState(() => getPosCartDraft(owner));

  const activeCategory = categories[activeCategoryIndex];
  const activeCategoryId = activeCategory?.id || "all";

  const loadOptions = useCallback(async (signal) => {
    try {
      const data = await getPosOptions({ signal });
      const apiCategories = data.categories || [];

      setCategories([
        {
          id: "all",
          title: "All Products",
          name: "All Products",
          itemsText: `${apiCategories.reduce(
            (sum, item) => sum + Number(item._count?.products || 0),
            0
          )} Items`,
          iconSrc: makeFallbackCategoryIcon("All Products"),
        },
        ...apiCategories.map((item) => {
          const firstProductImage = item.products?.[0]?.image || item.products?.[0]?.imageUrl || "";

          const categoryImage = item.image || item.imageUrl || "";
          const imageSource = categoryImage || firstProductImage || "";
          const uploadFolder = categoryImage ? "categories" : "products";

          return {
            id: item.id,
            title: item.name,
            name: item.name,
            itemsText: `${Number(item._count?.products || 0)} Items`,
            iconSrc: resolveAssetUrl(
              imageSource,
              makeFallbackCategoryIcon(item.name),
              uploadFolder
            ),
          };
        }),
      ]);

      setCustomers(data.customers || []);
      setStores(data.stores || []);
      setWarehouses(data.warehouses || []);
      setAvailableDiscounts(data.discounts || []);
      setRuntimeSettings(mergeRuntimePolicy(data.runtimeSettings));
      setSummary(data.summary || {});

    } catch (error) {
      if (signal?.aborted || error?.code === "ERR_CANCELED") return;
      console.error("Failed to load POS options", error);
    }
  }, []);

  const loadProducts = useCallback(async (signal) => {
    try {
      setLoading(true);

      const data = await getPosProducts({
        search,
        categoryId: activeCategoryId,
        storeId: storeId || "all",
        warehouseId: warehouseId || "all",
        limit: 100,
      }, { signal });

      setProducts((data.products || []).map((item) => mapProduct(item, formatMoney)));
    } catch (error) {
      if (signal?.aborted || error?.code === "ERR_CANCELED") return;
      console.error("Failed to load POS products", error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [activeCategoryId, storeId, warehouseId, search, formatMoney]);

  useEffect(() => {
    const controller = new AbortController();
    loadOptions(controller.signal);
    return () => controller.abort();
  }, [loadOptions]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(() => {
      loadProducts(controller.signal);
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [loadProducts]);

  useEffect(() => {
    if (!ownerIsCurrent()) return;
    if (Object.keys(cart || {}).length === 0) {
      clearPosCartDraft(owner);
      return;
    }

    savePosCartDraft(cart, owner);
  }, [cart, owner, ownerIsCurrent]);

  useEffect(() => {
    const checkOwner = () => { if (!ownerIsCurrent()) window.location.reload(); };
    const onStorage = event => { if (event.key === "zensoft_pos_user" || event.key === null) checkOwner(); };
    window.addEventListener("zensoft:auth-changed", checkOwner);
    window.addEventListener("storage", onStorage);
    return () => { window.removeEventListener("zensoft:auth-changed", checkOwner); window.removeEventListener("storage", onStorage); };
  }, [ownerIsCurrent]);

  useEffect(() => {
    if (hasLegacyPosData()) appToast.warning("Older offline orders or cart data need owner verification. They are preserved but will not sync automatically.");
  }, []);

  const refreshOfflineQueueCount = useCallback(() => {
    setOfflineQueueCount(getQueuedPosOrderCount(owner));
    setIsOnline(isBrowserOnline());
  }, [owner]);

  const syncPendingOrders = useCallback(async () => {
    if (!canWriteForOwner() || !isBrowserOnline() || offlineSyncInFlight.current) {
      refreshOfflineQueueCount();
      return;
    }

    offlineSyncInFlight.current = true;
    try {
      setSyncingOfflineOrders(true);
      const result = await syncQueuedPosOrders(createPosOrder, {
        shouldContinue: canWriteForOwner,
        onSynced: (sale) => {
          appToast.create(`Synced offline order: ${sale?.invoiceNo || "POS order"}`);
        },
      }, owner);
      if (!ownerIsCurrent()) return;

      refreshOfflineQueueCount();

      if (result.synced > 0) {
        await loadOptions();
        await loadProducts();
      }

      if (result.synced > 0 && result.failed === 0) {
        appToast.success(`${result.synced} offline POS order${result.synced > 1 ? "s" : ""} synced successfully`);
      }
    } catch (error) {
      console.error("Failed to sync offline POS orders", error);
      appToast.error(error?.response?.data?.message || error?.message || "Failed to sync offline POS orders");
    } finally {
      offlineSyncInFlight.current = false;
      setSyncingOfflineOrders(false);
      refreshOfflineQueueCount();
    }
  }, [loadOptions, loadProducts, refreshOfflineQueueCount, owner, ownerIsCurrent, canWriteForOwner]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingOrders();
    };
    const handleOffline = () => setIsOnline(false);
    // Storage events are sent to other tabs, not the tab that performed the write.
    const handleQueueStorage = event => {
      if (event.key === null || event.key.startsWith("zensoft_pos_offline_queue:v2:")) refreshOfflineQueueCount();
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("storage", handleQueueStorage);
    window.addEventListener("zensoft:pos-offline-queue-change", refreshOfflineQueueCount);

    refreshOfflineQueueCount();
    if (isBrowserOnline() && getQueuedPosOrderCount(owner) > 0) syncPendingOrders();

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("storage", handleQueueStorage);
      window.removeEventListener("zensoft:pos-offline-queue-change", refreshOfflineQueueCount);
    };
  }, [refreshOfflineQueueCount, syncPendingOrders, owner]);

  const cartArray = useMemo(() => getCartArray(cart), [cart]);
  const paymentMethods = useMemo(() => {
    const configured = PAYMENT_METHOD_OPTIONS.filter(
      (item) =>
        !item.setting || runtimeSettings.paymentMethods?.[item.setting] !== false
    ).map(({ value, label }) => ({ value, label }));

    if (configured.length > 1) {
      configured.push({ value: "MULTIPLE", label: "Multiple" });
    }

    return configured;
  }, [runtimeSettings.paymentMethods]);

  useEffect(() => {
    if (
      paymentMethods.length > 0 &&
      !paymentMethods.some((item) => item.value === paymentMethod)
    ) {
      setPaymentMethod(paymentMethods[0].value);
    }
  }, [paymentMethod, paymentMethods]);

  useEffect(() => {
    setAppliedPromotion(null);
  }, [cart]);

  const productCount = cartArray.reduce(
    (sum, item) => sum + Number(item.qty || 0),
    0
  );

  const cartSubTotal = cartArray.reduce(
    (sum, item) => sum + Number(item.price || 0) * Number(item.qty || 0),
    0
  );

  const subTotal = appliedPromotion?.pricing?.subtotal ?? cartSubTotal;
  const configuredTaxRate = Math.min(
    Math.max(Number(runtimeSettings.tax.defaultTaxRate || 0), 0),
    100
  );
  const taxRate = runtimeSettings.tax.enableTax ? configuredTaxRate / 100 : 0;
  const tax =
    appliedPromotion?.pricing?.tax ??
    Number(
      (
        runtimeSettings.tax.taxInclusive && taxRate > 0
          ? subTotal - subTotal / (1 + taxRate)
          : subTotal * taxRate
      ).toFixed(2)
    );
  const discount = appliedPromotion?.pricing?.discount ?? 0;
  const shipping = appliedPromotion?.pricing?.shipping ?? 0;
  const grandTotal =
    appliedPromotion?.pricing?.grandTotal ??
    Number(
      (
        subTotal +
        (runtimeSettings.tax.taxInclusive ? 0 : tax) +
        shipping -
        discount
      ).toFixed(2)
    );
  const giftCardApplied = appliedPromotion?.pricing?.giftCardAmount ?? 0;
  const remainingPayable = appliedPromotion?.pricing?.remainingPayable ?? grandTotal;

  const clearPromotions = useCallback(() => {
    setAppliedPromotion(null);
  }, []);

  const applyPromotions = useCallback(async ({
    couponCode = "",
    discountId = "none",
    giftCardNo = "",
    giftCardAmount = "",
  } = {}) => {
    if (
      !runtimeSettings.pos.allowDiscountAtPos &&
      (String(couponCode || "").trim() ||
        (discountId && discountId !== "none"))
    ) {
      appToast.warning("Discounts are disabled in POS settings");
      return null;
    }

    if (cartArray.length === 0) {
      appToast.warning("Add at least one product before applying a promotion");
      return null;
    }

    const request = {
      items: cartArray.map((item) => ({ productId: item.id, quantity: item.qty })),
      couponCode: String(couponCode || "").trim() || undefined,
      discountId: discountId && discountId !== "none" ? discountId : undefined,
      giftCardNo: String(giftCardNo || "").trim() || undefined,
      giftCardAmount: giftCardAmount === "" ? undefined : Number(giftCardAmount),
    };

    if (!request.couponCode && !request.discountId && !request.giftCardNo) {
      clearPromotions();
      appToast.create("Promotion cleared");
      return null;
    }

    try {
      setApplyingPromotion(true);
      const pricing = await previewPosPromotions(request);
      setAppliedPromotion({ request, pricing });
      appToast.success("Promotion applied successfully");
      return pricing;
    } catch (error) {
      setAppliedPromotion(null);
      appToast.error(error?.response?.data?.message || "Promotion could not be applied");
      return null;
    } finally {
      setApplyingPromotion(false);
    }
  }, [cartArray, clearPromotions, runtimeSettings.pos.allowDiscountAtPos]);

  const addToCart = (product) => {
    setCart((prev) => {
      const existing = prev[product.id];

      if (existing) {
        if (existing.qty >= product.quantity) return prev;

        return {
          ...prev,
          [product.id]: {
            ...existing,
            qty: existing.qty + 1,
          },
        };
      }

      return {
        ...prev,
        [product.id]: {
          ...product,
          qty: 1,
        },
      };
    });
  };

  const handleScanResult = async (scanCode) => {
    if (!ownerIsCurrent()) return;
    if (!runtimeSettings.mobile.cameraScanner) {
      appToast.warning("Camera scanner is disabled in mobile settings");
      return;
    }

    const code = String(scanCode || "").trim();

    if (!code) {
      appToast.warning("No barcode or QR code detected");
      return;
    }

    const candidates = getScanCandidates(code);
    const localProduct = pickScannedProduct(products, code);

    if (localProduct) {
      addToCart(localProduct);
      appToast.create(`${localProduct.name} added to cart by scan`);
      return;
    }

    try {
      let matchedProduct = null;

      for (const searchCode of candidates) {
        const data = await getPosProducts({
          search: searchCode,
          categoryId: "all",
          storeId: storeId || "all",
          warehouseId: warehouseId || "all",
          limit: 20,
        });

        if (!ownerIsCurrent()) return;
        const scannedProducts = (data.products || []).map((item) => mapProduct(item, formatMoney));
        matchedProduct = pickScannedProduct(scannedProducts, code);

        if (matchedProduct) break;
      }

      if (!matchedProduct) {
        appToast.warning(`No product found for scanned code: ${candidates[0] || code}`);
        return;
      }

      if (!ownerIsCurrent()) return;
      addToCart(matchedProduct);
      appToast.create(`${matchedProduct.name} added to cart by scan`);
    } catch (error) {
      console.error("Failed to find scanned POS product", error);
      appToast.error(error?.response?.data?.message || "Failed to scan product");
    }
  };

  const incrementQty = (key) => {
    setCart((prev) => {
      const item = prev[key];
      if (!item) return prev;
      if (item.qty >= item.quantity) return prev;

      return {
        ...prev,
        [key]: {
          ...item,
          qty: item.qty + 1,
        },
      };
    });
  };

  const decrementQty = (key) => {
    setCart((prev) => {
      const item = prev[key];
      if (!item) return prev;

      if (item.qty <= 1) {
        const next = { ...prev };
        delete next[key];
        return next;
      }

      return {
        ...prev,
        [key]: {
          ...item,
          qty: item.qty - 1,
        },
      };
    });
  };

  const removeItem = (key) => {
    setCart((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const clearCart = () => {
    setCart({});
    setInvoiceCustomFieldValue("");
    clearPromotions();
  };

  const submitOrder = async (status = "COMPLETED", options = {}) => {
    if (!canWriteForOwner()) {
      appToast.warning("POS create permission is required to save an order");
      return null;
    }
    if (cartArray.length === 0) {
      alert("Please select at least one product.");
      return null;
    }

    if (status === "HOLD" && !runtimeSettings.pos.allowHoldBill) {
      appToast.warning("Hold bill is disabled in POS settings");
      return null;
    }

    if (
      status === "COMPLETED" &&
      runtimeSettings.pos.requireCustomerForSale &&
      customerId === "walk-in"
    ) {
      appToast.warning("Select a customer before completing this sale");
      return null;
    }

    const automaticPrintFormat =
      status === "COMPLETED" && runtimeSettings.printer.autoPrintReceipt
        ? runtimeSettings.printer.defaultPrintTemplate === "A4 Invoice"
          ? "invoice"
          : "receipt"
        : null;
    const selectedPrintFormat = options.printFormat || automaticPrintFormat;
    const requestedPrintFormat =
      selectedPrintFormat === "receipt" &&
      isMobileDevice() &&
      !runtimeSettings.mobile.mobileReceipt
        ? null
        : selectedPrintFormat;

    if (selectedPrintFormat === "receipt" && !requestedPrintFormat) {
      appToast.warning("Mobile receipt printing is disabled in settings");
    }

    const printWindow = requestedPrintFormat
      ? createPrintPreviewWindow("Preparing POS receipt")
      : null;

    const payload = {
      clientOrderId: options.clientOrderId || makeClientOrderId(),
      expectedOwner: owner,
      customerId: customerId === "walk-in" ? null : customerId,
      storeId: storeId && storeId !== "all" ? storeId : null,
      warehouseId: warehouseId && warehouseId !== "all" ? warehouseId : null,
      status,
      paymentMethod: options.paymentMethod || paymentMethod,
      paidAmount:
        options.paidAmount !== undefined
          ? options.paidAmount
          : undefined,
      splitPayments: options.splitPayments || undefined,
      couponCode: appliedPromotion?.request?.couponCode,
      discountId: appliedPromotion?.request?.discountId,
      giftCardNo: appliedPromotion?.request?.giftCardNo,
      giftCardAmount: appliedPromotion?.pricing?.giftCardAmount,
      items: cartArray.map((item) => ({
        productId: item.id,
        quantity: item.qty,
      })),
      customFields:
        runtimeSettings.customFields.enableCustomFields &&
        runtimeSettings.customFields.invoiceCustomField &&
        invoiceCustomFieldValue.trim()
          ? {
              [runtimeSettings.customFields.invoiceCustomField]:
                invoiceCustomFieldValue.trim(),
            }
          : undefined,
    };

    const saveOfflineOrder = async (reason = "Offline") => {
      if (printWindow && !printWindow.closed) printWindow.close();
      if (!canWriteForOwner()) return null;
      setSaving(true);
      try {
        await queuePosOrder(payload, reason, owner, canWriteForOwner);
      } catch (error) {
        appToast.error(`Offline order could not be saved. Cart retained. ${error?.message || ""}`);
        return null;
      } finally {
        setSaving(false);
      }
      if (!ownerIsCurrent()) return null;
      refreshOfflineQueueCount();
      clearCart();
      appToast.warning("POS order saved offline. It will sync automatically when internet is back.");
      return { queued: true, clientOrderId: payload.clientOrderId };
    };

    if (!isBrowserOnline()) {
      return saveOfflineOrder("Browser offline");
    }

    try {
      setSaving(true);

      const sale = await createPosOrder(payload);
      if (!ownerIsCurrent()) { if (printWindow && !printWindow.closed) printWindow.close(); return null; }

      if (requestedPrintFormat) {
        await printSaleDocument(sale, {
          format: requestedPrintFormat,
          formatMoney,
          printWindow,
        });
      }

      clearCart();
      setInvoiceCustomFieldValue("");
      await loadOptions();
      await loadProducts();
      refreshOfflineQueueCount();

      alert(
        status === "COMPLETED"
          ? `Order completed: ${sale.invoiceNo}`
          : `Order saved: ${sale.invoiceNo}`
      );

      return sale;
    } catch (error) {
      if (isNetworkError(error)) {
        return await saveOfflineOrder(error?.message || "Network error");
      }

      if (printWindow && !printWindow.closed) {
        printWindow.close();
      }
      console.error("Failed to create POS order", error);
      alert(error?.response?.data?.message || "Failed to create POS order.");
      return null;
    } finally {
      setSaving(false);
    }
  };

  return {
    loading,
    saving,
    canCreateOrders,
    isOnline,
    offlineQueueCount,
    syncingOfflineOrders,
    syncPendingOrders,
    search,
    setSearch,
    activeCategoryIndex,
    setActiveCategoryIndex,
    categories,
    products,
    customers,
    stores,
    warehouses,
    availableDiscounts: runtimeSettings.pos.allowDiscountAtPos
      ? availableDiscounts
      : [],
    runtimeSettings,
    taxSettings: runtimeSettings.tax,
    paymentMethods,
    posSettings: runtimeSettings.pos,
    mobileSettings: runtimeSettings.mobile,
    customFieldSettings: runtimeSettings.customFields,
    printerSettings: runtimeSettings.printer,
    invoiceCustomFieldValue,
    setInvoiceCustomFieldValue,
    summary,
    customerId,
    setCustomerId,
    storeId,
    setStoreId,
    warehouseId,
    setWarehouseId,
    paymentMethod,
    setPaymentMethod,
    orderType,
    setOrderType,
    cartArray,
    productCount,
    subTotal,
    tax,
    discount,
    shipping,
    grandTotal,
    giftCardApplied,
    remainingPayable,
    appliedPromotion,
    applyingPromotion,
    applyPromotions,
    clearPromotions,
    addToCart,
    handleScanResult,
    incrementQty,
    decrementQty,
    removeItem,
    clearCart,
    submitOrder,
    loadProducts,
  };
}
