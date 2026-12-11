import React from "react";
import { Barcode, ChevronLeft, ChevronRight, RefreshCcwDot, Search } from "lucide-react";
import { GrPowerReset } from "react-icons/gr";
import { BsCart3 } from "react-icons/bs";
import { useNavigate } from "react-router-dom";

import ButtonComponent from "@/components/ui/ChangeButton";
import ProductsDate from "@/components/ui/ProductsDate";
import Footer from "@/components/ui/Footer";
import { Input } from "@/components/ui/input";
import CategoryCard from "@/components/ui/pos/PosCategoryCard";
import ProductCard from "@/components/ui/pos/PosProductCard";
import PosOrderSidebar from "@/components/ui/pos/PosOrderSidebar";
import PosScannerModal from "@/components/ui/pos/PosScannerModal";
import PosSyncStatus from "@/components/ui/pos/PosSyncStatus";
import { usePosRegister } from "./logic/usePosRegister";

export default function POS1() {
  const navigate = useNavigate();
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
    loadProducts,
  } = usePosRegister();

  const totalCategories = categories.length || 1;

  const handlePrevCategory = () => {
    setActiveCategoryIndex((prev) =>
      prev === 0 ? totalCategories - 1 : prev - 1
    );
  };

  const handleNextCategory = () => {
    setActiveCategoryIndex((prev) =>
      prev === totalCategories - 1 ? 0 : prev + 1
    );
  };

  return (
    <div className="w-full min-w-0 max-w-full space-y-6">
      <ProductsDate />

      <PosSyncStatus
        isOnline={isOnline}
        offlineQueueCount={offlineQueueCount}
        syncingOfflineOrders={syncingOfflineOrders}
        canCreateOrders={canCreateOrders}
        syncPendingOrders={syncPendingOrders}
      />

      <div className="flex flex-col items-stretch gap-4 lg:flex-row lg:items-start">
        <div className="w-full min-w-0 flex-1 space-y-4">
          <div className="flex flex-wrap gap-2 rounded-md border border-gray-200 bg-white p-2.5 shadow-md dark:border-slate-700 dark:bg-slate-800">
            <ButtonComponent
              title="View Orders"
              className="bg-teal-600 text-white gap-2 hover:bg-orange-600"
              icon={<BsCart3 size={16} />}
              onClick={() => navigate("/sales/sales/pos-orders")}
            />

            <ButtonComponent
              title="Reset"
              className="bg-indigo-600 text-white gap-2 hover:bg-orange-600"
              icon={<GrPowerReset size={16} />}
              onClick={clearCart}
            />

            <ButtonComponent
              title="Transactions"
              className="bg-blue-600 text-white gap-2 hover:bg-orange-600"
              icon={<RefreshCcwDot size={16} />}
              onClick={loadProducts}
            />

            {mobileSettings.cameraScanner ? (
              <ButtonComponent
                title="Scan"
                className="bg-slate-900 text-white gap-2 hover:bg-orange-600 dark:bg-blue-600"
                icon={<Barcode size={16} />}
                onClick={openScanner}
              />
            ) : null}
          </div>

          <div className="border-b border-gray-200 py-4 dark:border-slate-700">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <h1 className="pb-4 text-xl font-semibold text-slate-800 dark:text-slate-300">
                Categories
              </h1>

              <div className="flex gap-2">
                <ButtonComponent
                  title=""
                  onClick={handlePrevCategory}
                  className="rounded-full border bg-white text-slate-800 gap-2 hover:bg-slate-600 dark:bg-slate-800 dark:text-white"
                  icon={<ChevronLeft size={16} />}
                />

                <ButtonComponent
                  title=""
                  onClick={handleNextCategory}
                  className="rounded-3xl border bg-orange-500 text-white gap-2 hover:bg-slate-600"
                  icon={<ChevronRight size={16} />}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pb-4 md:grid-cols-4 xl:grid-cols-4">
              {categories.map((cat, index) => (
                <CategoryCard
                  key={cat.id}
                  title={cat.title || cat.name}
                  itemsText={cat.itemsText}
                  iconSrc={cat.iconSrc}
                  active={index === activeCategoryIndex}
                  onClick={() => setActiveCategoryIndex(index)}
                />
              ))}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <h1 className="text-xl font-semibold text-slate-800 dark:text-slate-300">
                Products
              </h1>

              <div className="relative w-full max-w-sm">
                <Search className="absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />

                <Input
                  placeholder="Search products..."
                  className="pl-8"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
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
              <div className="max-h-[calc(100vh-420px)] min-h-[320px] overflow-y-auto pr-2 pb-4 no-scrollbar">
                <div className="grid grid-cols-[repeat(auto-fill,minmax(150px,170px))] justify-start gap-4">
                  {products.map((product) => (
                    <ProductCard
                      key={product.id}
                      category={product.category}
                      name={product.name}
                      quantityText={product.quantityText}
                      priceText={product.priceText}
                      imageSrc={product.imageSrc}
                      className="cursor-pointer hover:outline-orange-500"
                      onClick={() => addToCart(product)}
                    />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="w-full min-w-0 shrink-0 lg:w-[340px] xl:w-[360px]">
          <PosOrderSidebar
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
