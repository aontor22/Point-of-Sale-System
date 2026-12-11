import React from "react";
import { Barcode, Search } from "lucide-react";

import ButtonComponent from "@/components/ui/ChangeButton";
import Footer from "@/components/ui/Footer";
import { Input } from "@/components/ui/input";
import PosOrderSidebar from "@/components/ui/pos/PosOrderSidebar";
import PosScannerModal from "@/components/ui/pos/PosScannerModal";
import PosSyncStatus from "@/components/ui/pos/PosSyncStatus";
import CategoryCard from "@/components/ui/pos/Pos2Card";
import ProductCard from "@/components/ui/pos/Pos3ProductCard";
import { usePosRegister } from "./logic/usePosRegister";
import { formatAppDate } from "@/utils/dateTime";

export default function POS3() {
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

  const name = "Udoy Chowdhury";
  const currentdate = formatAppDate();

  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      <div className="flex min-w-0 flex-col items-stretch gap-4 xl:flex-row xl:items-start">
        <div className="min-w-0 flex-1 space-y-4">
          <div className="flex flex-col items-stretch gap-3 pb-4 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">
                Welcome, {name}
              </h1>
              <span className="text-slate-500">{currentdate}</span>
              <PosSyncStatus
                className="mt-3 max-w-md"
                isOnline={isOnline}
                offlineQueueCount={offlineQueueCount}
                syncingOfflineOrders={syncingOfflineOrders}
                canCreateOrders={canCreateOrders}
                syncPendingOrders={syncPendingOrders}
              />
            </div>

            <div className="relative w-full min-w-0 max-w-sm sm:w-auto">
              <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

              <Input
                placeholder="Search products"
                className="pl-8"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <ButtonComponent
              title="View All Categories"
              className="w-full bg-indigo-900 text-white gap-2 hover:bg-orange-600 sm:ml-2 sm:w-auto"
              icon=""
              onClick={() => setActiveCategoryIndex(0)}
            />

            {mobileSettings.cameraScanner ? (
              <ButtonComponent
                title="Scan"
                className="w-full bg-blue-600 text-white gap-2 hover:bg-orange-600 sm:ml-2 sm:w-auto"
                icon={<Barcode size={16} />}
                onClick={openScanner}
              />
            ) : null}
          </div>

          <div className="flex flex-wrap gap-3">
            {categories.map((cat, index) => (
              <CategoryCard
                key={cat.id}
                label={cat.title || cat.name}
                isActive={index === activeCategoryIndex}
                onClick={() => setActiveCategoryIndex(index)}
              />
            ))}
          </div>

          {loading ? (
            <div className="rounded-md border bg-white p-8 text-center text-sm text-slate-500">
              Loading products...
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-md border bg-white p-8 text-center text-sm text-slate-500">
              No products found
            </div>
          ) : (
            <div className="max-h-[calc(100vh-300px)] min-h-[360px] overflow-y-auto pr-2 pb-4 no-scrollbar">
              <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,170px))] justify-start gap-4">
                {products.map((product) => (
                  <ProductCard
                    key={product.id}
                    name={product.name}
                    price={product.price}
                    quantity={product.quantity}
                    imageSrc={product.imageSrc}
                    onAdd={() => addToCart(product)}
                    onClick={() => addToCart(product)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="w-full min-w-0 shrink-0 xl:w-[340px] 2xl:w-[360px]">
          <PosOrderSidebar
            compact
            customers={customers}
            stores={stores}
            warehouses={warehouses}
            availableDiscounts={availableDiscounts}
            customerId={customerId}
            setCustomerId={setCustomerId}
            storeId={storeId}
            setStoreId={setStoreId}
            warehouseId={warehouseId}
            setWarehouseId={setWarehouseId}
            paymentMethod={paymentMethod}
            setPaymentMethod={setPaymentMethod}
            paymentMethods={paymentMethods}
            posSettings={posSettings}
            taxSettings={taxSettings}
            mobileSettings={mobileSettings}
            customFieldSettings={customFieldSettings}
            invoiceCustomFieldValue={invoiceCustomFieldValue}
            setInvoiceCustomFieldValue={setInvoiceCustomFieldValue}
            cartArray={cartArray}
            productCount={productCount}
            subTotal={subTotal}
            tax={tax}
            discount={discount}
            shipping={shipping}
            grandTotal={grandTotal}
            giftCardApplied={giftCardApplied}
            remainingPayable={remainingPayable}
            appliedPromotion={appliedPromotion}
            applyingPromotion={applyingPromotion}
            applyPromotions={applyPromotions}
            clearPromotions={clearPromotions}
            saving={saving}
            canCreateOrders={canCreateOrders}
            incrementQty={incrementQty}
            decrementQty={decrementQty}
            removeItem={removeItem}
            clearCart={clearCart}
            submitOrder={submitOrder}
          />
        </div>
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
