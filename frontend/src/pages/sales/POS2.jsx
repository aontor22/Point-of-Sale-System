import React from "react";
import {
  AlertTriangle,
  Barcode,
  ChevronDown,
  Filter,
  PackageSearch,
  Search,
  ShoppingCart,
  Store,
  User,
  UserPlus2,
} from "lucide-react";

import Footer from "@/components/ui/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import Pos2CheckoutPanel from "@/components/ui/pos/Pos2CheckoutPanel";
import PosScannerModal from "@/components/ui/pos/PosScannerModal";
import PosSyncStatus from "@/components/ui/pos/PosSyncStatus";
import { usePosRegister } from "./logic/usePosRegister";
import { useCurrency } from "@/context/CurrencyContext";

const SummaryCard = ({ icon, label, value, tone = "blue" }) => {
  const tones = {
    blue: "bg-blue-50 text-blue-600",
    green: "bg-green-50 text-green-600",
    purple: "bg-purple-50 text-purple-600",
    orange: "bg-orange-50 text-orange-600",
  };

  return (
    <div className="flex min-w-0 items-center sm:min-w-[170px] gap-3 rounded-xl border bg-white px-4 py-3 shadow-sm dark:border-slate-700 dark:bg-slate-800">
      <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tones[tone]}`}>
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
        <p className="break-words text-sm font-bold text-slate-900 dark:text-white">{value}</p>
      </div>
    </div>
  );
};

const ProductCard = ({ product, onAdd }) => {
  const isLow = product.quantity <= 10;

  return (
    <div className="group overflow-hidden rounded-2xl border bg-white p-3 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-slate-700 dark:bg-slate-800">
      <div className="relative flex h-36 items-center justify-center rounded-xl bg-slate-50 dark:bg-slate-900/50">
        <img
          src={product.imageSrc}
          alt={product.name}
          className="h-full w-full rounded-xl object-contain p-2"
          loading="lazy"
        />
        <Badge
          className={`absolute left-3 top-3 border-0 ${
            isLow
              ? "bg-orange-100 text-orange-700 hover:bg-orange-100"
              : "bg-green-100 text-green-700 hover:bg-green-100"
          }`}
        >
          {isLow ? "Low Stock" : "Available"}
        </Badge>
      </div>

      <div className="mt-3">
        <p className="line-clamp-1 text-sm font-bold text-slate-900 dark:text-white">
          {product.name}
        </p>
        <p className="mt-1 text-xs text-slate-500">SKU: {product.sku}</p>

        <div className="mt-3 flex items-end justify-between gap-2">
          <div>
            <p className="text-sm font-bold text-blue-600">{product.priceText}</p>
            <p className="text-xs font-semibold text-emerald-600">
              Stock: {product.quantity}
            </p>
          </div>

          <Button
            type="button"
            variant="outline"
            className="h-8 border-blue-200 px-3 text-xs font-semibold text-blue-600 hover:bg-blue-50"
            onClick={() => onAdd(product)}
          >
            + Add
          </Button>
        </div>
      </div>
    </div>
  );
};

export default function POS2() {
  const { formatMoney } = useCurrency();
  const [scannerOpen, setScannerOpen] = React.useState(false);
  const [scannerRevealKey, setScannerRevealKey] = React.useState(0);

  const openScanner = () => {
    setScannerOpen(true);
    setScannerRevealKey((prev) => prev + 1);
  };

  const {
    loading,
    saving,
    isOnline,
    offlineQueueCount,
    syncingOfflineOrders,
    canCreateOrders,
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
    availableDiscounts,
    summary,
    customerId,
    setCustomerId,
    storeId,
    setStoreId,
    warehouseId,
    setWarehouseId,
    paymentMethod,
    setPaymentMethod,
    paymentMethods,
    posSettings,
    taxSettings,
    mobileSettings,
    customFieldSettings,
    invoiceCustomFieldValue,
    setInvoiceCustomFieldValue,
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
  } = usePosRegister();

  return (
    <div className="min-h-screen w-full min-w-0 max-w-full space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            POS 2
          </h1>
          <div className="mt-1 flex items-center gap-2 text-sm text-slate-500">
            <span>Dashboard</span>
            <span>/</span>
            <span className="font-medium text-slate-700 dark:text-slate-300">POS 2</span>
          </div>
          <PosSyncStatus
            className="mt-3"
            isOnline={isOnline}
            offlineQueueCount={offlineQueueCount}
            syncingOfflineOrders={syncingOfflineOrders}
            canCreateOrders={canCreateOrders}
            syncPendingOrders={syncPendingOrders}
          />
        </div>

        <div className="grid min-w-0 max-w-full grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <SummaryCard
            icon={<Store className="h-5 w-5" />}
            label="Today's Sales"
            value={formatMoney(summary.todaySales)}
            tone="blue"
          />
          <SummaryCard
            icon={<ShoppingCart className="h-5 w-5" />}
            label="Total Orders"
            value={Number(summary.totalOrders || 0).toLocaleString()}
            tone="green"
          />
          <SummaryCard
            icon={<User className="h-5 w-5" />}
            label="Last Customer"
            value={summary.lastCustomer || "Walk-in Customer"}
            tone="purple"
          />
          <SummaryCard
            icon={<AlertTriangle className="h-5 w-5" />}
            label="Low Stock Alerts"
            value={`${Number(summary.lowStockCount || 0)} Items`}
            tone="orange"
          />
        </div>
      </div>

      <div className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_360px] 2xl:grid-cols-[minmax(0,1fr)_390px]">
        <div className="min-w-0 space-y-4">
          <div className="rounded-2xl border bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                  Customer
                </label>
                <div className="flex min-w-0 gap-2">
                  <Select value={customerId} onValueChange={setCustomerId}>
                    <SelectTrigger className="h-10 min-w-0 max-w-full">
                      <SelectValue placeholder="Walk-in Customer" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="walk-in">Walk-in Customer</SelectItem>
                      {customers.map((item) => (
                        <SelectItem key={item.id} value={item.id}>
                          {item.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="icon" className="h-10 w-10">
                    <UserPlus2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                  Store
                </label>
                <Select value={storeId || "all"} onValueChange={setStoreId}>
                  <SelectTrigger className="h-10 min-w-0 max-w-full">
                    <SelectValue placeholder="All Store" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Store</SelectItem>
                    {stores.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold text-slate-500">
                  Warehouse
                </label>
                <Select value={warehouseId || "all"} onValueChange={setWarehouseId}>
                  <SelectTrigger className="h-10 min-w-0 max-w-full">
                    <SelectValue placeholder="All Warehouse" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Warehouse</SelectItem>
                    {warehouses.map((item) => (
                      <SelectItem key={item.id} value={item.id}>
                        {item.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="mt-4 grid min-w-0 grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,460px)]">
              <div className="relative">
                <Barcode className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Scan barcode or search product..."
                  className="h-10 pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <div data-testid="pos2-order-type-controls" className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                  Order Type
                </span>
                {[
                  { label: "Sale", value: "SALE" },
                  { label: "Return", value: "RETURN" },
                  { label: "Quotation", value: "QUOTATION" },
                ].map((item) => (
                  <Button
                    key={item.value}
                    type="button"
                    variant={orderType === item.value ? "default" : "outline"}
                    className={orderType === item.value ? "bg-blue-600 hover:bg-blue-700" : ""}
                    onClick={() => setOrderType(item.value)}
                  >
                    {item.label}
                  </Button>
                ))}
                {mobileSettings.cameraScanner ? (
                  <Button
                    type="button"
                    variant="outline"
                    className="h-10 gap-2 border-blue-200 text-blue-600 hover:bg-blue-50 dark:border-blue-900 dark:text-blue-300 dark:hover:bg-blue-950/40"
                    onClick={openScanner}
                  >
                    <Barcode className="h-4 w-4" />
                    Scan
                  </Button>
                ) : null}
              </div>
            </div>
          </div>

          <div className="rounded-2xl border bg-white p-4 shadow-sm dark:border-slate-700 dark:bg-slate-800">
            <div className="flex flex-wrap gap-2">
              {categories.map((cat, index) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategoryIndex(index)}
                  className={`rounded-xl border px-4 py-2 text-sm font-semibold transition ${
                    index === activeCategoryIndex
                      ? "border-blue-600 bg-blue-600 text-white shadow-sm"
                      : "border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                  }`}
                >
                  {cat.title || cat.name}
                </button>
              ))}

              <button
                type="button"
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
              >
                More <ChevronDown className="ml-1 inline h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap gap-3">
              <div className="relative min-w-0 basis-full flex-1 sm:min-w-[260px] sm:basis-auto">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <Input
                  placeholder="Search products by name, SKU or barcode..."
                  className="h-10 pl-9"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              <Button type="button" variant="outline" className="h-10 gap-2">
                <Filter className="h-4 w-4" />
                Filters
              </Button>

              <Button type="button" variant="outline" className="h-10 gap-2">
                Sort: Popular
                <ChevronDown className="h-4 w-4" />
              </Button>
            </div>

            <div className="mt-4 max-h-[calc(100vh-430px)] min-h-[360px] overflow-y-auto pr-2 no-scrollbar">
              {loading ? (
                <div className="flex h-[360px] items-center justify-center rounded-xl border border-dashed text-sm text-slate-500">
                  Loading products...
                </div>
              ) : products.length === 0 ? (
                <div className="flex h-[360px] flex-col items-center justify-center rounded-xl border border-dashed text-sm text-slate-500">
                  <PackageSearch className="mb-3 h-8 w-8" />
                  No products found
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      product={product}
                      onAdd={addToCart}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        <Pos2CheckoutPanel
          cartArray={cartArray}
          productCount={productCount}
          subTotal={subTotal}
          tax={tax}
          discount={discount}
          shipping={shipping}
          grandTotal={grandTotal}
          giftCardApplied={giftCardApplied}
          remainingPayable={remainingPayable}
          availableDiscounts={availableDiscounts}
          appliedPromotion={appliedPromotion}
          applyingPromotion={applyingPromotion}
          applyPromotions={applyPromotions}
          clearPromotions={clearPromotions}
          paymentMethod={paymentMethod}
          setPaymentMethod={setPaymentMethod}
          paymentMethods={paymentMethods}
          posSettings={posSettings}
          taxSettings={taxSettings}
          mobileSettings={mobileSettings}
          customFieldSettings={customFieldSettings}
          invoiceCustomFieldValue={invoiceCustomFieldValue}
          setInvoiceCustomFieldValue={setInvoiceCustomFieldValue}
          saving={saving}
          canCreateOrders={canCreateOrders}
          incrementQty={incrementQty}
          decrementQty={decrementQty}
          removeItem={removeItem}
          clearCart={clearCart}
          submitOrder={submitOrder}
        />
      </div>

      {mobileSettings.cameraScanner ? (
        <PosScannerModal
          open={scannerOpen}
          onClose={() => setScannerOpen(false)}
          onScanSuccess={handleScanResult}
          revealKey={scannerRevealKey}
        />
      ) : null}

      <Footer />
    </div>
  );
}
